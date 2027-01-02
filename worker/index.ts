import { Admin } from './admin'
import { Push } from './push'
import { GitHubStore, Conflict, GithubFailure } from './github'
import { seal, unseal } from './vault'
import { Buffer } from 'node:buffer'
import { portalService } from '../scripts/portalService'
import { ClientOrderDeleteSubmission } from '../src/types/ClientOrderRequest'

type Env = {
  PORTAL: {
    idFromName(name: string): unknown
    get(id: unknown): { fetch(req: Request): Promise<Response> }
  }
  ADMIN_KEY: string
  PORTAL_VAULT_KEY: string
  ORIGIN: string
  LOGIN_LIMIT: { limit(input: { key: string }): Promise<{ success: boolean }> }
}
export interface Storage {
  setAlarm?(time: number): Promise<void>
  sql: {
    databaseSize: number
    exec(sql: string, ...args: (string | number)[]): Iterable<Record<string, string>>
  }
  transactionSync(action: () => void): void
}

interface Socket extends WebSocket {
  serializeAttachment(data: object): void
  deserializeAttachment(): { admin?: boolean; clientId?: string } | null
}
declare const WebSocketPair: { new (): [Socket, Socket] }
interface Context {
  storage: Storage
  acceptWebSocket(socket: Socket): void
  getWebSockets(): Socket[]
}
export class Portal {
  private admin: Admin
  private push: Push
  private storage: Storage
  private pending = Promise.resolve()
  constructor(
    private ctx: Context,
    private env: Env,
  ) {
    this.storage = ctx.storage
    this.admin = new Admin(this.storage)
    this.push = new Push(this.storage, env.PORTAL_VAULT_KEY, env.ORIGIN)
    ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS files (name TEXT, part INTEGER, data TEXT, PRIMARY KEY(name,part))',
    )
  }
  private remote?: GitHubStore
  private setting() {
    return Array.from(this.storage.sql.exec("SELECT data FROM files WHERE name=':storage'"))[0]?.data
  }
  private async store() {
    const config = this.setting()
    if (!config) return
    if (!this.remote) this.remote = new GitHubStore(await unseal(this.env.PORTAL_VAULT_KEY, config))
    return this.remote
  }
  private async configure(body: Buffer) {
    const { sql } = this.storage
    const { token } = JSON.parse(body.toString())
    if (typeof token !== 'string' || !/^github_pat_[A-Za-z0-9_]+$/.test(token))
      return Response.json({ error: 'Нужен Fine-grained PAT для basketBaza' }, { status: 400 })
    const encoded = await seal(this.env.PORTAL_VAULT_KEY, token).catch((e: unknown) => {
      throw new GithubFailure(
        'Не удалось зашифровать ключ доступа (' + (e instanceof Error ? e.name : 'vault') + ').',
      )
    })
    const git = new GitHubStore(token)
    await git.verify()
    const view = await git.open()
    const files = new Map<string, string>()
    if (!this.setting()) {
      for (const row of sql.exec(
        "SELECT name,data FROM files WHERE name != ':storage' ORDER BY name,part",
      )) {
        files.set(row.name, (files.get(row.name) ?? '') + row.data)
      }
      if (!files.has('users.json')) throw Error('No user database')
      if (view.files.size) {
        // A previous migration may have committed just before losing its response.
        for (const [name, value] of files)
          if ((await git.read(view, name)) !== value) throw new Conflict()
        if (view.files.size !== files.size + 1) throw new Conflict()
      }
    } else if (!view.files.has('users.json')) throw Error('Missing remote database')
    files.set('version.json', JSON.stringify({ version: 1, connected: new Date().toISOString() }))
    await git.commit(view, files)
    let verified = await git.open()
    for (const ms of [350, 900, 1800]) {
      if (verified.files.has('users.json') && verified.files.has('version.json')) break
      await new Promise((resolve) => setTimeout(resolve, ms))
      verified = await git.open()
    }
    if (!verified.files.has('users.json') || !verified.files.has('version.json'))
      throw Error('Missing migration')
    this.storage.transactionSync(() => {
      sql.exec("INSERT OR REPLACE INTO files VALUES(':storage',0,?)", encoded)
    })
    this.remote = git
    return Response.json({ github: true })
  }
  async alarm() {
    if (this.push.seriesDue()) {
      const result = await this.fetch(new Request('https://internal/api/client-orders'))
      if (!result.ok) throw Error('Recurring order sync failed')
    }
    await this.push.alarm(async () => {
      const git = await this.store(),
        view = await git?.open()
      const raw =
        git && view
          ? await git.read(view, 'client-order-requests.json')
          : Array.from(
              this.storage.sql.exec(
                "SELECT data FROM files WHERE name='client-order-requests.json' ORDER BY part",
              ),
              (r) => r.data,
            ).join('')
      const placed = new Map<string, Set<string>>()
      for (const item of JSON.parse(raw || '{"requests":[]}').requests) {
        if (typeof item.clientId !== 'string' || typeof item.deliveryDate !== 'string') continue
        const dates = placed.get(item.clientId) || new Set<string>()
        dates.add(item.deliveryDate)
        placed.set(item.clientId, dates)
      }
      return placed
    })
  }
  private upgrade() {
    const pair = new WebSocketPair()
    this.ctx.acceptWebSocket(pair[1])
    return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit)
  }
  async webSocketMessage(socket: Socket, message: string | ArrayBuffer) {
    if (typeof message !== 'string' || message.length > 1024 || socket.deserializeAttachment()) {
      socket.close(1008, 'invalid subscription')
      return
    }
    try {
      const auth = JSON.parse(message)
      if (this.admin.valid(auth.key) || (this.env.ADMIN_KEY && auth.key === this.env.ADMIN_KEY)) {
        socket.serializeAttachment({ admin: true })
      } else {
        if (!auth.sessionId || !auth.clientId) {
          socket.close(4003, 'access denied')
          return
        }
        const git = await this.store()
        const users = JSON.parse(
          git
            ? await git.read(await git.open(), 'users.json')
            : Array.from(
                this.storage.sql.exec("SELECT data FROM files WHERE name='users.json' ORDER BY part"),
                (row) => row.data,
              ).join(''),
        ).users
        if (
          !auth.sessionId ||
          !users.some(
            (user: { role: string; clientId: string; sessionId: string }) =>
              user.role === 'user' &&
              user.clientId === auth.clientId &&
              user.sessionId === auth.sessionId,
          )
        ) {
          socket.close(4003, 'access denied')
          return
        }
        socket.serializeAttachment({ clientId: auth.clientId })
      }
      socket.send('ready')
    } catch {
      socket.close(1008, 'invalid subscription')
    }
  }
  webSocketClose(socket: Socket) {
    socket.close(1000)
  }
  private broadcast(req: Request, body: Buffer, returnOwner?: string) {
    const path = new URL(req.url).pathname
    const input = body.length ? JSON.parse(body.toString()) : {}
    const clientId = returnOwner ?? input.clientId ?? input.expected?.clientId
    const inbox =
      (path === '/api/client-orders' || path === '/api/discussion') && input.clientId
        ? 'orders'
        : path === '/api/client-returns'
          ? 'returns'
          : ''
    for (const socket of this.ctx.getWebSockets()) {
      try {
        const target = socket.deserializeAttachment()
        if (!target) continue
        if (target.admin) {
          if (inbox) socket.send(inbox)
          if (path === '/api/users' && req.method === 'DELETE') socket.send('orders')
        } else if (target.clientId === clientId) {
          if (path === '/api/users') socket.close(4003, 'credentials changed')
          else socket.send('history')
        }
      } catch {
        /* A disconnected subscriber will refresh when it reconnects. */
      }
    }
  }
  async fetch(req: Request) {
    if (new URL(req.url).pathname === '/api/events') return this.upgrade()
    const body = Buffer.from(await req.arrayBuffer())
    const result = this.pending.then(async () => {
      for (let attempt = 0; ; attempt++) {
        try {
          return await this.handle(req, body)
        } catch (error) {
          if (
            !(error instanceof Conflict) ||
            attempt >= 2 ||
            new URL(req.url).pathname === '/api/storage'
          )
            throw error
        }
      }
    })
    this.pending = result.then(
      () => {},
      () => {},
    )
    return result
  }
  private async handle(req: Request, body: Buffer) {
    const { sql } = this.storage
    const path = new URL(req.url).pathname
    if (path === '/internal/session')
      return new Response(null, { status: this.admin.valid(body.toString()) ? 204 : 401 })
    if (path === '/api/admin') {
      const input = JSON.parse(body.toString())
      const response = await this.admin.handle(
        input,
        this.env.ADMIN_KEY,
        this.env.PORTAL_VAULT_KEY,
        this.setting(),
      )
      if (response.ok && input.action === 'reset')
        for (const socket of this.ctx.getWebSockets())
          if (socket.deserializeAttachment()?.admin)
            try {
              socket.close(4003, 'password changed')
            } catch {}
      return response
    }
    if (path === '/api/push' && req.headers.get('X-Admin') === '1')
      return this.push.register(req.method, 'admin', body.length ? JSON.parse(body.toString()) : {})
    if (path === '/api/storage') {
      if (req.method === 'PUT') {
        try {
          const result = await this.configure(body)
          return result
        } catch (error) {
          const message =
            error instanceof GithubFailure
              ? error.message
              : error instanceof Conflict
                ? 'Обнаружена другая версия portal. Перенос остановлен.'
                : error instanceof Error && error.message === 'Missing encryption key'
                  ? 'Не настроен ключ шифрования Worker.'
                  : error instanceof Error && error.message === 'Missing migration'
                    ? 'GitHub ещё не вернул созданные файлы. Повторите подключение.'
                    : error instanceof Error && error.message === 'No user database'
                      ? 'В Cloudflare нет базы пользователей.'
                      : 'Ошибка сервиса при подготовке или проверке записи GitHub.'
          return Response.json({ error: message }, { status: 409 })
        }
      }
      return Response.json({
        bytes: sql.databaseSize,
        github: !!this.setting(),
      })
    }
    const git = await this.store()
    const view = await git?.open()
    if (view && !view.files.has('users.json')) throw Error('Missing users.json')
    const writes = new Map<string, string | null>()
    const source = async (key: string) =>
      git && view
        ? git.read(view, key)
        : Array.from(
            sql.exec('SELECT data FROM files WHERE name=? ORDER BY part', key),
            (row) => row.data,
          ).join('')
    const raw = async (key: string) => (writes.has(key) ? writes.get(key) : source(key))
    if (path === '/api/push') {
      const clientId = req.headers.get('X-Client-Id'),
        session = req.headers.get('Authorization')
      const users = JSON.parse(await source('users.json')).users
      if (
        !clientId ||
        !session ||
        !users.some(
          (u: { role: string; clientId: string; sessionId: string }) =>
            u.role === 'user' &&
            u.clientId === decodeURIComponent(clientId) &&
            u.sessionId &&
            session === 'Bearer ' + u.sessionId,
        )
      )
        return Response.json({ error: 'Требуется вход' }, { status: 403 })
      return this.push.register(
        req.method,
        'user:' + decodeURIComponent(clientId),
        body.length ? JSON.parse(body.toString()) : {},
      )
    }
    const nonce = req.headers.get('Idempotency-Key')
    let receipt = ''
    if (
      nonce &&
      /^[a-f0-9-]{36}$/.test(nonce) &&
      req.method === 'POST' &&
      (path === '/api/client-orders' || path === '/api/client-returns')
    ) {
      const input = JSON.parse(body.toString())
      const user = JSON.parse((await raw('users.json')) || '{"users":[]}').users.find(
        (u: { role: string; clientId: string; sessionId: string }) =>
          u.role === 'user' &&
          u.clientId === input.clientId &&
          u.sessionId &&
          u.sessionId === input.sessionId,
      )
      if (user) {
        receipt = 'receipt' + path + '/' + Buffer.from(user.clientId).toString('base64url')
        const previous = JSON.parse((await raw(receipt)) || '{}')
        const seen = previous.recent?.find((r: { nonce: string }) => r.nonce === nonce)
        if (seen && previous.session === user.sessionId) return new Response(seen.result)
        if (previous.nonce === nonce && previous.session === user.sessionId)
          return new Response(previous.result)
      }
    }
    const expanding = path === '/api/client-orders' && req.method === 'GET'
    let oldQueue: string | undefined
    let seriesFile: string | undefined
    let returnOwner: string | undefined
    let returnRequest:
      { clientId: string; orderId: string; resolution: string; reason: string } | undefined
    let account:
      | { clientId: string; client?: { name: string }; orders: Array<{ id: string; number: string }> }
      | undefined
    const service = portalService({
      async readFile(key) {
        const value = await raw(key)
        if (expanding && key === 'client-order-requests.json' && oldQueue === undefined)
          oldQueue = value || '{"requests":[]}'
        if (expanding && key === 'client-order-series.json') seriesFile = value || '{"series":[]}'
        if (
          value &&
          key === 'client-return-requests.json' &&
          path === '/api/client-returns' &&
          (req.method === 'PATCH' || req.method === 'DELETE')
        ) {
          const { id } = JSON.parse(body.toString())
          returnRequest = JSON.parse(value).requests.find((r: { id: string }) => r.id === id)
          returnOwner = returnRequest?.clientId
        }
        if (!value) throw Object.assign(Error(), { code: 'ENOENT' })
        if (key.startsWith('client-accounts/')) {
          const client = JSON.parse(value)
          account = client
          if (client.catalogFile) {
            const catalog = await raw(client.catalogFile)
            if (!catalog) throw Error('Missing catalog')
            delete client.catalogFile
            client.products = JSON.parse(catalog)
            return JSON.stringify(client)
          }
        }
        return value
      },
      async writeJson(key, value) {
        if (
          key.startsWith('client-accounts/') &&
          value &&
          typeof value === 'object' &&
          'products' in value &&
          Array.isArray(value.products)
        ) {
          const { products, ...client } = value
          const catalog = JSON.stringify(products)
          const catalogFile =
            'catalog/' +
            Buffer.from(
              await crypto.subtle.digest('SHA-256', new TextEncoder().encode(catalog)),
            ).toString('hex')
          if (!(await raw(catalogFile))) writes.set(catalogFile, catalog)
          value = { ...client, catalogFile }
        }
        if (key.startsWith('client-accounts/') && (await raw(key)) === JSON.stringify(value)) return
        writes.set(key, JSON.stringify(value))
      },
      async remove(key) {
        writes.set(key, null)
      },
    })
    let result = ''
    const output = {
      statusCode: 500,
      setHeader() {},
      end(text: string) {
        result = text
      },
    }
    await service.handle(
      {
        url: req.url,
        method: req.method,
        async *[Symbol.asyncIterator]() {
          yield body
        },
      },
      output,
    )
    if (writes.size && output.statusCode < 300) {
      if (receipt) {
        const prior = JSON.parse((await raw(receipt)) || '{}')
        const recent =
          prior.session === JSON.parse(body.toString()).sessionId
            ? [{ nonce: prior.nonce, result: prior.result }, ...(prior.recent ?? [])].slice(0, 63)
            : []
        writes.set(
          receipt,
          JSON.stringify({ nonce, session: JSON.parse(body.toString()).sessionId, result, recent }),
        )
      }
      if (path === '/api/users' && req.method === 'DELETE') {
        const id = Buffer.from(JSON.parse(body.toString()).clientId).toString('base64url')
        for (const type of ['orders', 'returns'])
          writes.set('receipt/api/client-' + type + '/' + id, null)
      }
      let previous = '',
        current = ''
      const oldCatalogs = new Set<string>()
      for (const [key, text] of writes) {
        if (!key.startsWith('client-accounts/')) continue
        const old = await source(key)
        previous = old || ''
        current = text || ''
        const prev = old && JSON.parse(old).catalogFile
        const next = text && JSON.parse(text).catalogFile
        if (prev === next) continue
        if (prev) {
          const refs = Number((await raw('refs/' + prev)) || 0) - 1
          writes.set('refs/' + prev, refs > 0 ? String(refs) : null)
          if (refs <= 0) oldCatalogs.add(prev)
        }
        if (next) writes.set('refs/' + next, String(Number((await raw('refs/' + next)) || 0) + 1))
      }
      for (const prev of oldCatalogs) if (!(await raw('refs/' + prev))) writes.set(prev, null)
      if (git && view) await git.commit(view, writes)
      else
        this.storage.transactionSync(() => {
          for (const [key, text] of writes) {
            sql.exec('DELETE FROM files WHERE name=?', key)
            if (!text) continue
            for (let start = 0; start < text.length;) {
              let end = Math.min(text.length, start + 250000)
              if (/[\uD800-\uDBFF]/.test(text[end - 1])) end--
              sql.exec('INSERT INTO files VALUES(?,?,?)', key, start, text.slice(start, end))
              start = end
            }
          }
        })
      if (body.length)
        await this.push
          .changed(
            path,
            req.method,
            { ...JSON.parse(body.toString()), ...(returnOwner ? { clientId: returnOwner } : {}) },
            previous,
            current,
            {
              account,
              request:
                returnRequest ??
                (path === '/api/client-orders' || path === '/api/client-returns'
                  ? JSON.parse(result || '{}').request
                  : undefined),
            },
          )
          .catch(() => console.warn('Push queue unavailable'))
    }
    if (output.statusCode < 300) {
      const series = writes.get('client-order-series.json') ?? seriesFile
      if (series)
        await this.push
          .scheduleSeries(
            JSON.parse(series).series.some(
              (s: { until: string; lastDate: string }) => s.until > s.lastDate,
            ),
          )
          .catch(() => console.warn('Series schedule unavailable'))
      const expanded = writes.get('client-order-requests.json')
      if (expanding && oldQueue && expanded) {
        const previous = new Set(JSON.parse(oldQueue).requests.map((r: { id: string }) => r.id))
        const owners = new Map<string, { id: string; deliveryDate: string }>()
        for (const r of JSON.parse(expanded).requests)
          if (!previous.has(r.id) && !owners.has(r.clientId)) owners.set(r.clientId, r)
        for (const [clientId, request] of owners) {
          this.broadcast(req, Buffer.from(JSON.stringify({ clientId })))
          await this.push
            .changed(path, 'POST', { clientId }, '', '', { request })
            .catch(() => console.warn('Series push unavailable'))
        }
      }
      if (writes.size) this.broadcast(req, body, returnOwner)
      if (path !== '/api/client-returns' && writes.has('client-return-requests.json')) {
        for (const socket of this.ctx.getWebSockets()) {
          try {
            if (socket.deserializeAttachment()?.admin) socket.send('returns')
          } catch {
            /* reconnect refreshes the inbox */
          }
        }
      }
    }
    return new Response(result, { status: output.statusCode })
  }
}
async function route(req: Request, env: Env) {
  const url = new URL(req.url)
  const path = url.pathname
  const method = req.method
  url.search = ''
  if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 32) throw Error()
  if (path === '/api/events' && req.headers.get('Upgrade')?.toLowerCase() === 'websocket')
    return env.PORTAL.get(env.PORTAL.idFromName('main')).fetch(req)
  const auth = req.headers.get('Authorization')
  const portal = env.PORTAL.get(env.PORTAL.idFromName('main'))
  if (path === '/api/admin' && method === 'POST') {
    const body = await req.text()
    if (body.length > 4096) return new Response(null, { status: 413 })
    const input = JSON.parse(body)
    if (
      !['backup', 'logout'].includes(input.action) &&
      !(
        await env.LOGIN_LIMIT.limit({ key: 'admin:' + (req.headers.get('CF-Connecting-IP') ?? 'local') })
      ).success
    )
      return Response.json({ error: 'Слишком много попыток. Подождите минуту.' }, { status: 429 })
    return portal.fetch(new Request(url, { method, body }))
  }
  const admin =
    auth === 'Bearer ' + env.ADMIN_KEY ||
    (!!auth?.startsWith('Bearer adm_') &&
      (
        await portal.fetch(
          new Request('https://internal/internal/session', { method: 'POST', body: auth.slice(7) }),
        )
      ).ok)
  if (!admin && auth?.startsWith('Bearer adm_'))
    return Response.json({ error: 'Сессия истекла. Войдите снова.' }, { status: 401 })
  if (admin && method === 'PUT' && path === '/api/publish') {
    url.pathname = '/api/client-data'
    url.search = 'publish=1'
  }
  if (path === '/api/client-data' && method === 'PUT') url.search = 'catalog=1'
  if (path === '/api/discussion') url.search = admin ? 'admin=1' : ''
  const action = method + ' ' + path
  const fail = (status: number, error: string) => Response.json({ error }, { status })
  if (
    !admin &&
    ![
      'GET /api/push',
      'POST /api/push',
      'DELETE /api/push',
      'POST /api/discussion',
      'POST /api/login',
      'GET /api/client-data',
      'GET /api/client-session',
      'POST /api/client-orders',
      'PUT /api/client-orders',
      'DELETE /api/client-orders',
      'POST /api/client-returns',
    ].includes(action)
  )
    return fail(403, 'Проверьте ключ администратора')
  if (
    !/^\/api\/(discussion|push|login|users|storage|publish|client-(orders|returns|session|data))$/.test(
      path,
    )
  )
    return fail(404, 'Нет такого метода')
  if (!admin && path !== '/api/push' && method === 'GET') {
    if (!auth?.startsWith('Bearer ') || !req.headers.get('X-Client-Id'))
      return fail(401, 'Требуется вход')
    url.searchParams.set('clientId', decodeURIComponent(req.headers.get('X-Client-Id')!))
    url.searchParams.set('sessionId', auth.slice(7))
  }
  if (
    path === '/api/login' &&
    !(await env.LOGIN_LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'local' })).success
  )
    return fail(429, 'Слишком много попыток. Подождите минуту.')
  const limit = admin ? 8 * 1024 * 1024 : 65536
  if (Number(req.headers.get('Content-Length')) > limit) return fail(413, 'Слишком большой запрос')
  const body = Buffer.from(await req.arrayBuffer())
  if (body.length > limit) return fail(413, 'Слишком большой запрос')
  if (
    !admin &&
    path !== '/api/push' &&
    method === 'DELETE' &&
    !ClientOrderDeleteSubmission.safeParse(JSON.parse(body.toString())).success
  )
    return fail(403, 'Недостаточно прав')
  return env.PORTAL.get(env.PORTAL.idFromName('main')).fetch(
    new Request(url, {
      method,
      headers: {
        'X-Admin': admin ? '1' : '0',
        'X-Client-Id': req.headers.get('X-Client-Id') || '',
        Authorization: admin ? '' : auth || '',
        'Idempotency-Key': req.headers.get('Idempotency-Key') ?? '',
      },
      body: method === 'GET' ? undefined : body,
    }),
  )
}
export default {
  async fetch(req: Request, env: Env) {
    if (req.headers.get('Origin') !== env.ORIGIN) return new Response(null, { status: 403 })
    const headers = {
      'Access-Control-Allow-Origin': env.ORIGIN,
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Id, Idempotency-Key',
      'Access-Control-Allow-Methods': 'GET, PUT, POST, PATCH, DELETE, OPTIONS',
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
    }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    try {
      const response = await route(req, env)
      if (response.status === 101) return response
      return new Response(response.body, { status: response.status, headers })
    } catch (error) {
      if (String(error).includes('SQLITE_FULL'))
        return Response.json(
          { error: 'Хранилище заполнено. Заказ не отправлен. Свяжитесь с администратором.' },
          { status: 507, headers },
        )
      return Response.json(
        { error: 'Сервис заявок недоступен. Повторите попытку позже.' },
        { status: 503, headers },
      )
    }
  },
}

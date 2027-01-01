import { Buffer } from 'node:buffer'
import { portalService } from '../scripts/portalService'
import { ClientOrderDeleteSubmission } from '../src/types/ClientOrderRequest'

type Env = {
  PORTAL: {
    idFromName(name: string): unknown
    get(id: unknown): { fetch(req: Request): Promise<Response> }
  }
  ADMIN_KEY: string
  ORIGIN: string
  LOGIN_LIMIT: { limit(input: { key: string }): Promise<{ success: boolean }> }
}
interface Storage {
  sql: { exec(sql: string, ...args: (string | number)[]): Iterable<Record<string, string>> }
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
  private storage: Storage
  private pending = Promise.resolve()
  constructor(
    private ctx: Context,
    private env: Env,
  ) {
    this.storage = ctx.storage
    ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS files (name TEXT, part INTEGER, data TEXT, PRIMARY KEY(name,part))',
    )
  }
  private upgrade() {
    const pair = new WebSocketPair()
    this.ctx.acceptWebSocket(pair[1])
    return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit)
  }
  webSocketMessage(socket: Socket, message: string | ArrayBuffer) {
    if (typeof message !== 'string' || message.length > 1024 || socket.deserializeAttachment()) {
      socket.close(1008, 'invalid subscription')
      return
    }
    try {
      const auth = JSON.parse(message)
      if (this.env.ADMIN_KEY && auth.key === this.env.ADMIN_KEY) {
        socket.serializeAttachment({ admin: true })
      } else {
        const users = JSON.parse(
          Array.from(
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
  private broadcast(req: Request, body: Buffer) {
    const path = new URL(req.url).pathname
    const input = body.length ? JSON.parse(body.toString()) : {}
    const clientId = input.clientId ?? input.expected?.clientId
    const inbox =
      path === '/api/client-orders' && input.clientId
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
    const result = this.pending.then(() => this.handle(req, body))
    this.pending = result.then(
      () => {},
      () => {},
    )
    return result
  }
  private async handle(req: Request, body: Buffer) {
    const { sql } = this.storage
    const writes = new Map<string, string | null>()
    const service = portalService({
      async readFile(key) {
        const value = writes.has(key)
          ? writes.get(key)
          : Array.from(
              sql.exec('SELECT data FROM files WHERE name=? ORDER BY part', key),
              (row) => row.data,
            ).join('')
        if (!value) throw Object.assign(Error(), { code: 'ENOENT' })
        return value
      },
      async writeJson(key, value) {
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
    }
    if (writes.size && output.statusCode < 300) this.broadcast(req, body)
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
  const admin = auth === 'Bearer ' + env.ADMIN_KEY
  if (admin && method === 'PUT' && path === '/api/publish') {
    url.pathname = '/api/client-data'
    url.search = 'publish=1'
  }
  if (path === '/api/client-data' && method === 'PUT') url.search = 'catalog=1'
  const action = method + ' ' + path
  const fail = (status: number, error: string) => Response.json({ error }, { status })
  if (
    !admin &&
    ![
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
  if (!/^\/api\/(login|users|publish|client-(orders|returns|session|data))$/.test(path))
    return fail(404, 'Нет такого метода')
  if (!admin && method === 'GET') {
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
    method === 'DELETE' &&
    !ClientOrderDeleteSubmission.safeParse(JSON.parse(body.toString())).success
  )
    return fail(403, 'Недостаточно прав')
  return env.PORTAL.get(env.PORTAL.idFromName('main')).fetch(
    new Request(url, { method, body: method === 'GET' ? undefined : body }),
  )
}
export default {
  async fetch(req: Request, env: Env) {
    if (req.headers.get('Origin') !== env.ORIGIN) return new Response(null, { status: 403 })
    const headers = {
      'Access-Control-Allow-Origin': env.ORIGIN,
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Id',
      'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
    }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    try {
      const response = await route(req, env)
      if (response.status === 101) return response
      return new Response(response.body, { status: response.status, headers })
    } catch {
      return Response.json(
        { error: 'Сервис заявок недоступен. Повторите попытку позже.' },
        { status: 503, headers },
      )
    }
  },
}

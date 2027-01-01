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

export class Portal {
  private storage: Storage
  private pending = Promise.resolve()
  constructor(ctx: { storage: Storage }) {
    this.storage = ctx.storage
    ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS files (name TEXT, part INTEGER, data TEXT, PRIMARY KEY(name,part))',
    )
  }
  async fetch(req: Request) {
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
    return new Response(result, { status: output.statusCode })
  }
}
async function route(req: Request, env: Env) {
  const url = new URL(req.url)
  const path = url.pathname
  const method = req.method
  url.search = ''
  if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 32) throw Error()
  const auth = req.headers.get('Authorization')
  const admin = auth === 'Bearer ' + env.ADMIN_KEY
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
  if (!/^\/api\/(login|users|client-(orders|returns|session|data))$/.test(path))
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
      return new Response(response.body, { status: response.status, headers })
    } catch {
      return Response.json(
        { error: 'Сервис заявок недоступен. Повторите попытку позже.' },
        { status: 503, headers },
      )
    }
  },
}

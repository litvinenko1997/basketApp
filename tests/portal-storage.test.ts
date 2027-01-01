import { DatabaseSync } from 'node:sqlite'
import { expect, test, vi, afterEach } from 'vitest'
import api, { Portal } from '../worker/index'

afterEach(() => vi.unstubAllGlobals())
test('Перенос в приватный GitHub, повтор запроса, перезапуск, клиент без PAT', async () => {
  const db = new DatabaseSync(':memory:')
  const ctx = {
    storage: {
      sql: {
        databaseSize: 0,
        exec(query: string, ...args: (string | number)[]) {
          return db.prepare(query).all(...args) as Record<string, string>[]
        },
      },
      transactionSync(run: () => void) {
        run()
      },
    },
    getWebSockets: () => [],
    acceptWebSocket() {},
  }
  let portal: Portal
  const env = {
    ORIGIN: 'https://test.example',
    ADMIN_KEY: 'x'.repeat(64),
    PORTAL_VAULT_KEY: 'a'.repeat(64),
    LOGIN_LIMIT: { limit: async () => ({ success: true }) },
    PORTAL: { idFromName: () => '', get: () => portal },
  }
  portal = new Portal(ctx, env)
  const call = async (path: string, method: string, body?: object, admin = false, nonce = '') =>
    api.fetch(
      new Request('https://api.example/api/' + path, {
        method,
        headers: {
          Origin: env.ORIGIN,
          Authorization: admin ? 'Bearer ' + env.ADMIN_KEY : '',
          'Idempotency-Key': nonce,
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
      env,
    )
  const account = {
    clientId: 'test',
    role: 'user',
    sessionId: crypto.randomUUID(),
    password: '123456789',
    login: 'client123',
    createdAt: new Date().toISOString(),
  }
  const client = { id: 'test', name: 'test', contact: '', address: '', outlet: '', kind: '', phone: '' }
  expect((await call('users', 'PUT', account, true)).ok).toBe(true)
  expect(
    (
      await call(
        'publish',
        'PUT',
        {
          clientId: 'test',
          client,
          account,
          orders: [],
          returns: [],
          products: [{ id: 'p', pack: 1, price: 20, active: true }],
        },
        true,
      )
    ).ok,
  ).toBe(true)
  let privateRepo = false,
    head = 1
  const files = new Map<string, string>(),
    blobs = new Map<string, string>()
  const token = 'github_pat_test'
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    expect(init.redirect).toBe('manual')
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer ' + token)
    const path = url.split('basketBaza')[1]
    const input = JSON.parse(String(init.body || '{}'))
    if (!path) return Response.json({ private: privateRepo, full_name: 'litvinenko1997/basketBaza' })
    if (path === '/git/ref/heads/main') return Response.json({ object: { sha: String(head) } })
    if (path.startsWith('/git/commits/')) return Response.json({ tree: { sha: 't' + head } })
    if (path.startsWith('/git/trees/'))
      return Response.json({ tree: Array.from(files, ([path, sha]) => ({ type: 'blob', path, sha })) })
    if (path.startsWith('/git/blobs/'))
      return Response.json({
        encoding: 'base64',
        content: Buffer.from(blobs.get(path.split('/').pop()!)!).toString('base64'),
      })
    if (path === '/git/trees') {
      expect(input.base_tree).toBe('t' + head)
      for (const entry of input.tree) {
        if (entry.sha === null) files.delete(entry.path)
        else {
          const sha = crypto.randomUUID()
          files.set(entry.path, sha)
          blobs.set(sha, entry.content)
        }
      }
      return Response.json({ sha: 'next' })
    }
    if (path === '/git/commits') return Response.json({ sha: String(head + 1) })
    if (path === '/git/refs/heads/main') {
      expect(input.force).toBe(false)
      head++
      return Response.json({})
    }
    throw Error(path)
  })
  expect((await call('storage', 'PUT', { token })).status).toBe(403)
  expect((await call('storage', 'PUT', { token }, true)).status).toBe(409)
  privateRepo = true
  expect((await call('storage', 'PUT', { token }, true)).status).toBe(200)
  expect(files.has('portal/users.json')).toBe(true)
  const session = await (
    await call('login', 'POST', { login: account.login, password: account.password })
  ).json()
  expect(session).toEqual({ clientId: 'test', sessionId: account.sessionId })
  const input = { ...session, items: [{ productId: 'p', qty: 1 }] }
  const id = crypto.randomUUID()
  const first = await call('client-orders', 'POST', input, false, id)
  expect(first.status).toBe(201)
  portal = new Portal(ctx, env)
  const repeated = await call('client-orders', 'POST', input, false, id)
  expect(await repeated.json()).toEqual(await first.json())
  expect(head).toBe(3)
  expect(files.has('portal/client-order-requests.json')).toBe(true)
  expect(
    db.prepare("SELECT name FROM files WHERE name='client-order-requests.json'").get(),
  ).toBeUndefined()
  expect(JSON.stringify([...blobs.values()])).not.toContain(token)
  db.close()
})

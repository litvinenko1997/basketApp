import { DatabaseSync } from 'node:sqlite'
import { expect, test, vi } from 'vitest'
import api, { Portal } from '../worker/index'

test('Единый вход администратора с двух устройств и запрет повторной регистрации', async () => {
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
  const request = (input: object) =>
    api.fetch(
      new Request('https://api.example/api/admin', {
        method: 'POST',
        headers: { Origin: env.ORIGIN },
        body: JSON.stringify({ login: 'litvinenko_n.v@mail.ru', password: 'test-password', ...input }),
      }),
      env,
    )
  const check = (key: string) =>
    api.fetch(
      new Request('https://api.example/api/users', {
        headers: { Origin: env.ORIGIN, Authorization: 'Bearer ' + key },
      }),
      env,
    )
  expect((await request({ action: 'login' })).status).toBe(428)
  expect((await request({ action: 'register' })).status).toBe(403)
  const github = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(null, { status: 302 }))
    .mockResolvedValueOnce(Response.json({ key: env.ADMIN_KEY }))
  const first = await (async () => {
    try {
      expect((await request({ action: 'register', pat: 'test-only' })).status).toBe(403)
      expect(github.mock.calls[0][1]?.redirect).toBe('manual')
      return await request({ action: 'register', pat: 'test-only' })
    } finally {
      github.mockRestore()
    }
  })()
  expect(first.status).toBe(200)
  const one = (await first.json()).session
  expect((await request({ action: 'register', proof: env.ADMIN_KEY })).status).toBe(409)
  portal = new Portal(ctx, env)
  expect((await request({ action: 'login', password: 'wrong' })).status).toBe(401)
  const two = (await (await request({ action: 'login' })).json()).session
  expect(two).not.toBe(one)
  expect((await check(two)).ok).toBe(true)
  expect((await request({ action: 'reset', proof: env.ADMIN_KEY })).status).toBe(403)
  expect((await request({ action: 'change', token: one, next: 'new-password' })).ok).toBe(true)
  expect((await check(two)).status).toBe(401)
  expect((await request({ action: 'login' })).status).toBe(401)
  expect((await request({ action: 'login', password: 'new-password' })).ok).toBe(true)
  db.close()
})

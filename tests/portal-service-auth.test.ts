import { expect, test } from 'vitest'
import { portalService } from '../scripts/portalService'

async function login(database: unknown, credentials: unknown) {
  const service = portalService({
    readFile: async () => JSON.stringify(database),
    writeJson: async () => {},
    remove: async () => {},
  })
  const request = {
    url: 'http://localhost/api/login',
    method: 'POST',
    async *[Symbol.asyncIterator]() {
      yield JSON.stringify(credentials)
    },
  }
  let responseBody = ''
  const response = {
    statusCode: 0,
    setHeader: () => {},
    end: (body: string) => {
      responseBody = body
    },
  }
  await service.handle(request, response)
  return { status: response.statusCode, body: JSON.parse(responseBody) }
}

test('login error distinguishes invalid credentials from revoked access', async () => {
  const credentials = { login: 'clientlogin123', password: '12345678' }
  const invalid = await login(
    {
      users: [
        { login: 'litvinenko_n.v@mail.ru', role: 'admin' },
        {
          clientId: 'client-1',
          login: credentials.login,
          password: '87654321',
          role: 'user',
          createdAt: '2026-12-30T00:00:00.000Z',
          sessionId: '00000000-0000-4000-8000-000000000001',
        },
      ],
    },
    credentials,
  )
  const revoked = await login(
    {
      users: [{ login: 'litvinenko_n.v@mail.ru', role: 'admin' }],
      revokedLogins: [credentials.login],
    },
    credentials,
  )

  expect(invalid).toEqual({ status: 401, body: { error: 'Неверный логин или пароль' } })
  expect(revoked).toEqual({ status: 401, body: { error: 'Доступ клиента отозван' } })
})

test('revoking an account preserves its login marker for the next sign-in attempt', async () => {
  const credentials = { login: 'clientlogin123', password: '12345678' }
  const files = new Map([
    [
      'users.json',
      JSON.stringify({
        users: [
          { login: 'litvinenko_n.v@mail.ru', role: 'admin' },
          {
            clientId: 'client-1',
            login: credentials.login,
            password: credentials.password,
            role: 'user',
            createdAt: '2026-12-30T00:00:00.000Z',
            sessionId: '00000000-0000-4000-8000-000000000001',
          },
        ],
      }),
    ],
  ])
  const service = portalService({
    readFile: async (path) => {
      const value = files.get(path)
      if (value !== undefined) return value
      throw Object.assign(Error('Missing file'), { code: 'ENOENT' })
    },
    writeJson: async (path, value) => {
      files.set(path, JSON.stringify(value))
    },
    remove: async (path) => {
      files.delete(path)
    },
  })
  const request = async (method: string, path: string, body: unknown) => {
    const input = {
      url: 'http://localhost' + path,
      method,
      async *[Symbol.asyncIterator]() {
        yield JSON.stringify(body)
      },
    }
    let responseBody = ''
    const response = {
      statusCode: 0,
      setHeader: () => {},
      end: (value: string) => {
        responseBody = value
      },
    }
    await service.handle(input, response)
    return { status: response.statusCode, body: JSON.parse(responseBody) }
  }

  await request('DELETE', '/api/users', { clientId: 'client-1' })
  const result = await request('POST', '/api/login', credentials)

  expect(result).toEqual({ status: 401, body: { error: 'Доступ клиента отозван' } })
})

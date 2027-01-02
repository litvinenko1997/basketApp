import { readFileSync } from 'node:fs'
import 'fake-indexeddb/auto'
import { afterEach, expect, test, vi } from 'vitest'
import { signIn } from '@/features/auth/signIn'
import { signOut } from '@/features/auth/signOut'
import { changePassword } from '@/features/auth/changePassword'
import { passwordDigest } from '@/features/auth/passwordDigest'
import { getDevice } from '@/shared/db/getDevice'
import { db } from '@/shared/db/db'

afterEach(async () => {
  await db.settings.clear()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

test('вход пользователя-клиента открывает пользовательскую сессию', async () => {
  const dispatchEvent = vi.fn(),
    setItem = vi.fn()
  vi.stubGlobal(
    'FormData',
    class {
      get(name: string) {
        return name === 'login' ? ' clientlogin123 ' : name === 'password' ? '12 345678' : null
      }
    },
  )
  vi.stubGlobal('localStorage', { setItem })
  vi.stubGlobal('window', { dispatchEvent })
  vi.stubGlobal('fetch', async () =>
    Response.json({
      users: [
        { login: 'litvinenko_n.v@mail.ru', role: 'admin' },
        {
          clientId: 'client-1',
          login: 'clientlogin123',
          password: '12345678',
          role: 'user',
          createdAt: '2026-12-30T00:00:00.000Z',
          sessionId: '00000000-0000-4000-8000-000000000001',
        },
      ],
    }),
  )

  await signIn({} as HTMLFormElement)

  expect(setItem).toHaveBeenCalledWith(
    'basket.session',
    'user:client-1:00000000-0000-4000-8000-000000000001',
  )
  expect(dispatchEvent).toHaveBeenCalledWith(expect.any(Event))
})

test('сообщает об ошибке логина, если клиентской учётной записи нет в базе', async () => {
  const setItem = vi.fn()
  vi.stubGlobal(
    'FormData',
    class {
      get(name: string) {
        return name === 'login' ? 'clientlogin123' : name === 'password' ? '12345678' : null
      }
    },
  )
  vi.stubGlobal('localStorage', { setItem })
  vi.stubGlobal('fetch', async () =>
    Response.json({ users: [{ login: 'litvinenko_n.v@mail.ru', role: 'admin' }] }),
  )

  await expect(signIn({} as HTMLFormElement)).rejects.toThrow('Неверный логин или пароль')
  expect(setItem).not.toHaveBeenCalled()
})

test('сообщает, если доступ клиента отозван', async () => {
  vi.stubGlobal(
    'FormData',
    class {
      get(name: string) {
        return name === 'login' ? 'clientlogin123' : name === 'password' ? '12345678' : null
      }
    },
  )
  vi.stubGlobal('fetch', async () =>
    Response.json({
      users: [{ login: 'litvinenko_n.v@mail.ru', role: 'admin' }],
      revokedLogins: ['clientlogin123'],
    }),
  )

  await expect(signIn({} as HTMLFormElement)).rejects.toThrow('Доступ клиента отозван')
})

test('сохраняет сообщение об отзыве доступа перед возвратом ко входу', async () => {
  const setNotice = vi.fn(),
    reload = vi.fn()
  vi.stubGlobal('localStorage', { getItem: () => null, removeItem: vi.fn() })
  vi.stubGlobal('sessionStorage', { setItem: setNotice })
  vi.stubGlobal('location', { hash: '#/catalog', reload })

  await signOut('Доступ клиента отозван')

  expect(setNotice).toHaveBeenCalledWith('basket.authNotice', 'Доступ клиента отозван')
  expect(reload).toHaveBeenCalledOnce()
})

test('вход клиента получает только свою сессию', async () => {
  vi.stubEnv('DEV', false)
  vi.stubEnv('VITE_PORTAL_URL', 'https://portal.example')
  const setItem = vi.fn()
  vi.stubGlobal(
    'FormData',
    class {
      get(name: string) {
        return name === 'login' ? 'clientlogin123' : name === 'password' ? '12345678' : null
      }
    },
  )
  vi.stubGlobal('localStorage', { setItem })
  vi.stubGlobal('window', { dispatchEvent: vi.fn() })
  const fetch = vi.fn(async () =>
    Response.json({ clientId: 'client-1', sessionId: '00000000-0000-4000-8000-000000000001' }),
  )
  vi.stubGlobal('fetch', fetch)
  await signIn({} as HTMLFormElement)
  expect(fetch).toHaveBeenCalledWith(
    'https://portal.example/api/login',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ login: 'clientlogin123', password: '12345678' }),
    }),
  )
  expect(setItem).toHaveBeenCalledWith(
    'basket.session',
    'user:client-1:00000000-0000-4000-8000-000000000001',
  )
})

test('убирает пробелы из паролей перед проверкой и сохранением', async () => {
  const deviceBefore = await getDevice()
  await db.settings.put({
    ...deviceBefore,
    salt: 'test-salt',
    digest: await passwordDigest('localtest900', 'test-salt'),
  })
  const fields = new Map([
    ['old', 'local test 900'],
    ['next', 'new pass 123'],
    ['repeat', 'new pass 123'],
  ])
  vi.stubGlobal(
    'FormData',
    class {
      get(name: string) {
        return fields.get(name) ?? null
      }
    },
  )

  const reset = vi.fn()
  await changePassword({ reset } as unknown as HTMLFormElement)

  const device = await getDevice()
  expect(device.digest).toBe(await passwordDigest('newpass123', device.salt))
  expect(reset).toHaveBeenCalledOnce()
})

test('проверяет длину нового пароля после удаления пробелов', async () => {
  const deviceBefore = await getDevice()
  await db.settings.put({
    ...deviceBefore,
    salt: 'test-salt',
    digest: await passwordDigest('localtest900', 'test-salt'),
  })
  const fields = new Map([
    ['old', 'local test 900'],
    ['next', '123 4567'],
    ['repeat', '123 4567'],
  ])
  vi.stubGlobal(
    'FormData',
    class {
      get(name: string) {
        return fields.get(name) ?? null
      }
    },
  )

  await expect(changePassword({} as HTMLFormElement)).rejects.toThrow(
    'Новый пароль должен содержать от 8 до 128 символов',
  )
  expect((await getDevice()).digest).toBe(await passwordDigest('localtest900', 'test-salt'))
})

test('политика Pages разрешает подключение к API заявок', () => {
  const html = readFileSync('index.html', 'utf8')
  const portal = readFileSync('src/features/clients/portalUrl.ts', 'utf8').match(
    /https:\/\/[a-z0-9.-]+workers\.dev/,
  )?.[0]
  expect(portal).toBeTruthy()
  expect(html.match(/connect-src [^;]+/)?.[0].split(' ')).toContain(portal?.replace('https:', 'wss:'))
  expect(html.match(/connect-src [^;]+/)?.[0].split(' ')).toContain(portal)
})

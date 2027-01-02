import { cloudLogin } from './cloudLogin'
import { portalFetch } from '@/features/clients/portalFetch'
import { z } from 'zod'
import { passwordDigest } from '@/features/auth/passwordDigest'
import { getDevice } from '@/shared/db/getDevice'
import { activateAdmin } from './activateAdmin'
import { ClientAccount, LoginCredentials, UserDatabase, adminLogin } from '@/types/UserAccount'
import { getUserAccounts } from '@/features/clients/getUserAccounts'
import { requestLocalUsers } from '@/features/clients/requestLocalUsers'
import { removeAuthWhitespace } from './removeAuthWhitespace'
import { createClientSession } from './clientSession'

export async function signIn(form: HTMLFormElement) {
  const values = new FormData(form)
  const credentials = LoginCredentials.safeParse({
    login: removeAuthWhitespace(String(values.get('login') ?? '')),
    password: removeAuthWhitespace(String(values.get('password') ?? '')),
  })
  if (!credentials.success) throw Error(credentials.error.issues[0]?.message ?? 'Проверьте данные входа')
  const { login, password } = credentials.data
  const device = await getDevice()
  if (login === adminLogin) {
    if (!import.meta.env.DEV) await cloudLogin(values, password)
    else if (!device.digest) await activateAdmin(values, password)
    else if ((await passwordDigest(password, device.salt)) !== device.digest)
      throw Error('Неверный логин или пароль')
    if (import.meta.env.DEV) await getUserAccounts()
    localStorage.setItem('basket.session', 'admin')
  } else if (!import.meta.env.DEV) {
    const response = await portalFetch(false, '/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials.data),
    }).catch(() => {
      throw Error('Не удалось связаться с сервисом входа. Проверьте подключение и повторите попытку.')
    })
    const result = await response.json()
    if (!response.ok) throw Error(result.error || 'Не удалось войти')
    const identity = z
      .object({ clientId: z.string().min(1), sessionId: z.uuid() })
      .strict()
      .parse(result)
    localStorage.setItem(
      'basket.session',
      'user:' + encodeURIComponent(identity.clientId) + ':' + identity.sessionId,
    )
  } else {
    const database = UserDatabase.parse(await requestLocalUsers('GET'))
    if (database.revokedLogins?.includes(login.toLowerCase())) throw Error('Доступ клиента отозван')
    const account = database.users.find(
      (user): user is ClientAccount =>
        user.role === 'user' && user.login === login && user.password === password,
    )
    if (!account) throw Error('Неверный логин или пароль')
    localStorage.setItem('basket.session', createClientSession(account))
  }
  window.dispatchEvent(new Event('basket:auth'))
}

import { db } from '@/shared/db/db'
import { getUserAccounts } from './getUserAccounts'
import { saveClientAccount } from './saveClientAccount'
import type { ClientAccount } from '@/types/UserAccount'

export async function syncClientCredentials(clientId: string) {
  const client = await db.clients.get(clientId)
  if (!client) throw Error('Клиент не найден')
  const { portalLogin, portalPassword } = client
  if (!portalLogin || !portalPassword) throw Error('Для клиента не созданы данные доступа')

  const accounts = await getUserAccounts()
  const duplicate = accounts.find(
    (account) =>
      account.role === 'user' &&
      account.clientId !== clientId &&
      account.login.toLowerCase() === portalLogin.toLowerCase(),
  )
  if (duplicate) throw Error('Этот логин уже используется другим клиентом')

  const previous = accounts.find(
    (account): account is ClientAccount => account.role === 'user' && account.clientId === clientId,
  )
  const unchanged = previous?.login === portalLogin && previous.password === portalPassword
  const account: ClientAccount = {
    clientId,
    login: portalLogin,
    password: portalPassword,
    role: 'user',
    createdAt: client.portalCreatedAt ?? previous?.createdAt ?? new Date().toISOString(),
    sessionId: unchanged && previous.sessionId ? previous.sessionId : crypto.randomUUID(),
  }
  await saveClientAccount(account)
  if (!import.meta.env.DEV) window.dispatchEvent(new Event('basket:accounts'))
}

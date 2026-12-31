import { db } from '@/shared/db/db'
import { randomInt } from '@/shared/lib/randomInt'
import { getUserAccounts } from './getUserAccounts'
import { saveClientAccount } from './saveClientAccount'
import { deleteClientAccount } from './deleteClientAccount'
import type { ClientAccount } from '@/types/UserAccount'
import { uploadBackup } from '@/features/sync/uploadBackup'

const loginWords = [
  'stakan',
  'klubnika',
  'romashka',
  'konfeta',
  'yabloko',
  'kapusta',
  'malina',
  'vishnya',
  'limon',
  'ogurec',
  'pomidor',
  'bereza',
  'solnce',
  'oblako',
  'moroz',
  'iskra',
  'zerno',
  'myata',
]

export async function generateClientCredentials(clientId: string) {
  const clients = await db.clients.toArray()
  const client = clients.find((item) => item.id === clientId)
  if (!client) throw Error('Клиент не найден')
  const accounts = await getUserAccounts()
  const previous = accounts.find(
    (account): account is ClientAccount => account.role === 'user' && account.clientId === clientId,
  )
  const usedLogins = new Set([
    ...clients.filter((item) => item.id !== clientId).map((item) => item.portalLogin?.toLowerCase()),
    ...accounts
      .filter((account) => account.role === 'user' && account.clientId !== clientId)
      .map((account) => account.login.toLowerCase()),
  ])
  for (let attempt = 0; attempt < 100; attempt++) {
    const login = loginWords[randomInt(loginWords.length)] + String(10 + randomInt(990))
    if (usedLogins.has(login)) continue
    const password = Array.from({ length: 8 + randomInt(5) }, () => randomInt(10)).join('')
    const createdAt = new Date().toISOString()
    const account = {
      clientId,
      login,
      password,
      role: 'user' as const,
      createdAt,
      sessionId: crypto.randomUUID(),
    }
    await saveClientAccount(account)
    try {
      const updated = await db.clients.update(clientId, {
        portalLogin: login,
        portalPassword: password,
        portalCreatedAt: createdAt,
      })
      if (!updated) throw Error('Клиент не найден')
      if (!import.meta.env.DEV) await uploadBackup(false)
    } catch (error) {
      if (previous) await saveClientAccount(previous)
      else await deleteClientAccount(clientId, { preserveData: true })
      throw error
    }
    return
  }
  throw Error('Не удалось подобрать свободный логин. Попробуйте ещё раз')
}

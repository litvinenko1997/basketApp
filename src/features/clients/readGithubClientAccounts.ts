import { UserDatabase } from '@/types/UserAccount'

export async function readGithubClientAccounts() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { users: [], publicToken: undefined }
  const response = await fetch(
    'https://raw.githubusercontent.com/litvinenko1997/basketApp/main/public/client-accounts.json',
    { cache: 'no-store' },
  )
  if (response.status === 404) return { users: [], publicToken: undefined }
  if (!response.ok) throw Error('Не удалось получить публичную JSON-базу клиентских входов')
  let value: unknown
  try {
    value = await response.json()
  } catch {
    throw Error('JSON-база клиентских входов повреждена')
  }
  const parsed = UserDatabase.safeParse(value)
  if (!parsed.success) throw Error('JSON-база клиентских входов имеет неверный формат')
  return parsed.data
}

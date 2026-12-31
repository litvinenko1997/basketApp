import { getDevice } from '@/shared/db/getDevice'
import { githubRequest } from '@/features/sync/githubRequest'
import { remoteSha } from '@/features/sync/remoteSha'
import { UserDatabase, AdminAccount, adminLogin } from '@/types/UserAccount'

export async function readGithubClientAccounts() {
  const device = await getDevice()
  try {
    const response = await fetch(
      'https://raw.githubusercontent.com/litvinenko1997/basketApp/main/public/client-accounts.json',
      { cache: 'no-store' },
    )
    if (response.ok) {
      const parsed = UserDatabase.safeParse(await response.json())
      if (parsed.success) return parsed.data
    }
  } catch {
    // Если статический файл недоступен, пробуем приватную JSON-базу администраторского устройства.
  }
  if (!device.token)
    return { users: [AdminAccount.parse({ login: adminLogin, role: 'admin' })] }
  const file =
    '/contents/' +
    device.github.path +
    '/client-accounts.json?ref=' +
    encodeURIComponent(device.github.branch)
  const response = await githubRequest(device, file, 'GET', undefined, true)
  if (response.status === 404)
    return { users: [AdminAccount.parse({ login: adminLogin, role: 'admin' })] }
  let value: unknown
  try {
    value = await response.json()
  } catch {
    throw Error('JSON-база клиентских входов повреждена')
  }
  const parsed = UserDatabase.safeParse(value)
  if (!parsed.success) throw Error('JSON-база клиентских входов имеет неверный формат')
  await remoteSha(device, 'client-accounts.json')
  return parsed.data
}

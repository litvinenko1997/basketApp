import { getDevice } from '@/shared/db/getDevice'
import { githubRequest } from '@/features/sync/githubRequest'
import { remoteSha } from '@/features/sync/remoteSha'
import { UserDatabase, AdminAccount, adminLogin } from '@/types/UserAccount'

export async function readGithubClientAccounts() {
  const device = await getDevice()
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

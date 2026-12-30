import { ClientAccount } from '@/types/UserAccount'
import { requestLocalUsers } from './requestLocalUsers'
import { readGithubClientAccounts } from './readGithubClientAccounts'
import { writeGithubClientAccounts } from './writeGithubClientAccounts'

export async function saveClientAccount(account: ClientAccount) {
  if (!import.meta.env.DEV) {
    const database = await readGithubClientAccounts()
    const users = [
      ...database.users.filter(
        (user) => user.role !== 'user' || user.clientId !== account.clientId,
      ),
      account,
    ]
    await writeGithubClientAccounts(users)
    return
  }
  const saved = ClientAccount.parse(await requestLocalUsers('PUT', account))
  if (saved.clientId !== account.clientId) throw Error('Локальная база сохранила другого пользователя')
}

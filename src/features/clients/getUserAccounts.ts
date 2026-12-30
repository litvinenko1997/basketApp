import { UserDatabase } from '@/types/UserAccount'
import { requestLocalUsers } from './requestLocalUsers'
import { readGithubClientAccounts } from './readGithubClientAccounts'

export async function getUserAccounts() {
  if (!import.meta.env.DEV) return (await readGithubClientAccounts()).users
  return UserDatabase.parse(await requestLocalUsers('GET')).users
}

import { UserDatabase } from '@/types/UserAccount'
import { requestLocalUsers } from './requestLocalUsers'

export async function getUserAccounts() {
  if (!import.meta.env.DEV) return []
  return UserDatabase.parse(await requestLocalUsers('GET')).users
}

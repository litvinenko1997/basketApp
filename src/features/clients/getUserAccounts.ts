import { UserDatabase } from '@/types/UserAccount'
import { requestLocalUsers } from './requestLocalUsers'

export async function getUserAccounts() {
  return UserDatabase.parse(await requestLocalUsers('GET')).users
}

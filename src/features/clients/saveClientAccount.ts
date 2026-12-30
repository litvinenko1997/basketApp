import { ClientAccount } from '@/types/UserAccount'
import { requestLocalUsers } from './requestLocalUsers'

export async function saveClientAccount(account: ClientAccount) {
  const saved = ClientAccount.parse(await requestLocalUsers('PUT', account))
  if (saved.clientId !== account.clientId) throw Error('Локальная база сохранила другого пользователя')
}

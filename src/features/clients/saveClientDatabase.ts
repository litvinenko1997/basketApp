import { ClientDatabase } from '@/types/ClientDatabase'
import { requestLocalClientData } from './requestLocalClientData'

export async function saveClientDatabase(database: ClientDatabase) {
  const saved = ClientDatabase.parse(await requestLocalClientData(database))
  if (saved.clientId !== database.clientId) throw Error('Локальная база сохранила другого клиента')
}

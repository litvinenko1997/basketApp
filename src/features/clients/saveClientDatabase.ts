import { ClientDatabase } from '@/types/ClientDatabase'
import { requestLocalClientData } from './requestLocalClientData'

export async function saveClientDatabase(database: ClientDatabase, publish = false) {
  const saved = ClientDatabase.parse(await requestLocalClientData(database, publish))
  if (saved.clientId !== database.clientId) throw Error('Локальная база сохранила другого клиента')
}

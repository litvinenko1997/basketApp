import { ClientDatabase } from '@/types/ClientDatabase'
import { requestLocalUsers } from './requestLocalUsers'
import { z } from 'zod'

export async function deleteClientAccount(clientId: string, options: { preserveData?: boolean } = {}) {
  const result = z
    .object({ database: ClientDatabase.nullable() })
    .strict()
    .parse(await requestLocalUsers('DELETE', { clientId, ...options }))
  return result.database ?? undefined
}

import { ClientDatabase } from '@/types/ClientDatabase'
import { requestLocalUsers } from './requestLocalUsers'
import { z } from 'zod'
import { readGithubClientAccounts } from './readGithubClientAccounts'
import { writeGithubClientAccounts } from './writeGithubClientAccounts'

export async function deleteClientAccount(clientId: string, options: { preserveData?: boolean } = {}) {
  if (!import.meta.env.DEV) {
    const database = await readGithubClientAccounts()
    await writeGithubClientAccounts(
      database.users.filter((user) => user.role !== 'user' || user.clientId !== clientId),
    )
    return undefined
  }
  const result = z
    .object({ database: ClientDatabase.nullable() })
    .strict()
    .parse(await requestLocalUsers('DELETE', { clientId, ...options }))
  return result.database ?? undefined
}

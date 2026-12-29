import { clientKeys, type ClientKeyFields } from './clientKeys'

export function findDuplicateClient<T extends ClientKeyFields>(
  candidate: ClientKeyFields,
  clients: T[],
): T | undefined {
  const keys = new Set(clientKeys(candidate).filter((key) => key.startsWith('client:')))
  return clients.find((client) =>
    clientKeys(client).some((key) => key.startsWith('client:') && keys.has(key)),
  )
}

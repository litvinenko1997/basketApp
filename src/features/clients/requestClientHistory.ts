import { z } from 'zod'
import { ClientPortalData } from '@/types/ClientDatabase'

export async function requestClientAccess(clientId: string, sessionId: string, includeHistory: boolean) {
  const path = includeHistory ? '/api/client-data' : '/api/client-session'
  const response = await fetch(path + '?' + new URLSearchParams({ clientId, sessionId }).toString(), {
    cache: 'no-store',
  })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw Error('Локальная база клиента вернула неверный ответ')
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result)
    throw Error(error.success ? error.data.error : 'Не удалось проверить доступ клиента')
  }
  if (!includeHistory) return z.object({ active: z.boolean() }).strict().parse(result).active
  const data = ClientPortalData.parse(result)
  if (data.clientId !== clientId) throw Error('Загружены данные другого клиента')
  return data
}

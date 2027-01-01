import { portalFetch } from './portalFetch'
import { z } from 'zod'

export async function requestLocalClientData(database: unknown, publish = false) {
  const response = await portalFetch(true, publish ? '/api/publish' : '/api/client-data', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(database),
  })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw Error('Локальная база клиента вернула неверный ответ')
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result)
    throw Error(error.success ? error.data.error : 'Не удалось сохранить базу клиента')
  }
  return result
}

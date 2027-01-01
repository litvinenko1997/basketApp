import { portalFetch } from './portalFetch'
import { z } from 'zod'

export async function requestLocalUsers(method: 'GET' | 'PUT' | 'DELETE', body?: unknown) {
  const response = await portalFetch(true, '/api/users', {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw Error('Локальная база пользователей вернула неверный ответ')
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result)
    throw Error(error.success ? error.data.error : 'Не удалось обновить локальную базу пользователей')
  }
  return result
}

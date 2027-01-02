import { portalFetch } from './portalFetch'
import { z } from 'zod'

export async function requestLocalClientData(database: unknown, publish = false) {
  const id =
    publish && database && typeof database === 'object' && 'clientId' in database
      ? String(database.clientId)
      : ''
  const key = 'basket.publication.' + id
  const response = await portalFetch(true, publish ? '/api/publish' : '/api/client-data', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(
      id
        ? { ...Object(database), expectedPublication: localStorage.getItem(key) ?? undefined }
        : database,
    ),
  })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw Error('Локальная база клиента вернула неверный ответ')
  }
  if (id && result && typeof result === 'object') {
    if ('conflict' in result && typeof result.conflict === 'string') {
      localStorage.setItem('conflict.' + key, result.conflict)
      if ('comparison' in result && typeof result.comparison === 'string')
        localStorage.setItem('comparison.' + key, result.comparison)
    }
    if (response.ok && 'publication' in result && typeof result.publication === 'string') {
      localStorage.setItem(key, result.publication)
      localStorage.removeItem('conflict.' + key)
      localStorage.removeItem('comparison.' + key)
    }
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result)
    throw Error(error.success ? error.data.error : 'Не удалось сохранить базу клиента')
  }
  return result
}

import { z } from 'zod'
export async function acknowledgeClientOrder(id: string) {
  if (!import.meta.env.DEV) return
  const response = await fetch('/api/client-orders', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw Error('Сервис заявок вернул неверный ответ')
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result)
    throw Error(error.success ? error.data.error : 'Не удалось обработать заявку клиента')
  }
}

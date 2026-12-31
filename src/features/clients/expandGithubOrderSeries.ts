import { day } from '@/shared/lib/day'
import { shiftDate } from '@/shared/lib/shiftDate'
import { ClientOrderRequest } from '@/types/ClientOrderRequest'
import { readPublicOrderQueue } from './readPublicOrderQueue'
import { readGithubClientAccounts } from './readGithubClientAccounts'
import { writePublicFile } from './writePublicFile'

/**
 * Раскрывает серии повторяющихся заявок.
 * Вызывается со стороны пользователя (без PAT) и со стороны админа (с PAT).
 * Запись идёт через publicToken из client-accounts.json.
 */
export async function expandGithubOrderSeries() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return []
  const database = await readGithubClientAccounts()
  const token = database.publicToken
  if (!token) {
    // Нет publicToken — просто возвращаем очередь без расширения серий
    const queue = await readPublicOrderQueue()
    return queue.requests
  }

  const queue = await readPublicOrderQueue()
  const today = day()
  const nextRequests = [...queue.requests]
  let changed = false

  for (const base of queue.requests.filter((request) => request.seriesId)) {
    const series = nextRequests.filter((request) => request.seriesId === base.seriesId)
    let latest = series.reduce(
      (value, request) =>
        request.deliveryDate > value.deliveryDate ? request : value,
      base,
    )
    while (
      latest.deliveryDate < today &&
      latest.repeatUntil &&
      latest.deliveryDate < latest.repeatUntil
    ) {
      let next = shiftDate(latest.deliveryDate, latest.repeatStep ?? 1)
      while (
        latest.repeatWeekdays &&
        [0, 6].includes(new Date(next + 'T12:00:00').getDay())
      )
        next = shiftDate(next, 1)
      if (next > latest.repeatUntil || next > today) break
      if (
        nextRequests.some(
          (request) => request.seriesId === latest.seriesId && request.deliveryDate === next,
        )
      )
        break
      const generated = ClientOrderRequest.parse({
        ...latest,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        deliveryDate: next,
      })
      nextRequests.push(generated)
      latest = generated
      changed = true
    }
  }

  if (changed) {
    await writePublicFile(
      'client-order-requests.json',
      { requests: nextRequests, deletedIds: queue.deletedIds },
      token,
      'basket · расширение серии заявок',
    )
  }

  return nextRequests
}

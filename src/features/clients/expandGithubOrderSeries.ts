import { getDevice } from '@/shared/db/getDevice'
import { day } from '@/shared/lib/day'
import { shiftDate } from '@/shared/lib/shiftDate'
import { ClientOrderRequest } from '@/types/ClientOrderRequest'
import { readGithubOrderQueue } from './readGithubOrderQueue'
import { replaceGithubOrderQueue } from './replaceGithubOrderQueue'

export async function expandGithubOrderSeries() {
  const device = await getDevice()
  if (!device.token) throw Error('Для заявок через GitHub нужен Fine-grained PAT в профиле')
  const queue = await readGithubOrderQueue()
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
  if (changed) await replaceGithubOrderQueue(nextRequests, queue.deletedIds)
  return nextRequests
}

import type { Stop } from './planVisits'
import { day } from '@/shared/lib/day'
export function orderByHours(
  route: string[],
  stops: Stop[],
  date: string,
  fixed = false,
  now = new Date(),
) {
  const dow = new Date(date + 'T12:00').getDay()
  const minute = date === day(0, now) ? now.getHours() * 60 + now.getMinutes() : 540
  const points = new Map(stops.map((s) => [s.gps, s]))
  const remaining = route.slice(fixed ? 1 : 0),
    result = fixed ? route.slice(0, 1) : []
  let time = minute
  while (remaining.length) {
    const scores = remaining.map((gps, index) => {
      const hours = points.get(gps)?.orders[0].hours ?? ''
      const match = hours.match(
        /^(Ежедневно|Пн[–-]Пт|Пн[–-]Сб)\s+(\d{1,2})(?::(\d{2}))?\s*[–-]\s*(\d{1,2})(?::(\d{2}))?$/i,
      )
      if (!match) return index
      if (match[1].startsWith('Пн') && (!dow || (dow === 6 && match[1].endsWith('Пт'))))
        return 100000 + index
      const open = Number(match[2]) * 60 + Number(match[3] ?? 0),
        close = Number(match[4]) * 60 + Number(match[5] ?? 0) || 1440
      if (open > close && (time < close || time >= open)) return index
      if (time < open) return 10000 + open + index / 1000
      if (time >= close) return 100000 + index
      return close - time <= 45 ? close - time - 60 : index
    })
    const index = scores.indexOf(Math.min(...scores))
    if (scores[index] >= 10000 && scores[index] < 100000)
      time = Math.max(time, Math.floor(scores[index] - 10000))
    result.push(...remaining.splice(index, 1))
    time += 15
  }
  return result
}

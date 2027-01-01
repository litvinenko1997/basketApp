import { contactTime } from './contactTime'
import type { Client } from '@/types/Client'
export function visitsToday(clients: Client[], date: string) {
  const d = new Date(date + 'T12:00:00').getDay()
  return clients.filter((c) => {
    const start = c.visitStart ?? c.created
    if (!contactTime(c,date) || date < start || ['Пауза', 'Отказ'].includes(c.stage)) return false
    if (c.schedule === 'Разово') return date === start
    if (/ежедневно|каждый день/i.test(c.schedule)) return true
    if (c.schedule === 'Через день' || c.schedule === 'Каждые N дней')
      return (
        Math.round((Date.parse(date) - Date.parse(start)) / 86400000) %
          (c.schedule === 'Через день' ? 2 : (c.visitInterval ?? 3)) ===
        0
      )
    const days = c.schedule === 'Свои дни недели' ? (c.weekdays ?? []) : c.schedule.split(/[ ,;/]+/)
    return days.some((day) => day.toLowerCase() === ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'][d])
  })
}

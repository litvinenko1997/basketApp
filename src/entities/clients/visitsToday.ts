import type { Client } from '@/types/Client'
export function visitsToday(clients: Client[], date: string) {
  const d = new Date(date + 'T12:00:00').getDay()
  return clients.filter(
    (c) =>
      /ежедневно|каждый день/i.test(c.schedule) ||
      c.schedule
        .toLowerCase()
        .split(/[ ,;/]+/)
        .includes(['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'][d]),
  )
}

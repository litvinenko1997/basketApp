import type { Client } from '@/types/Client'
export function followUps(clients: Client[], today: string) {
  return clients
    .filter((c) => c.nextDate && c.nextDate <= today)
    .sort((a, b) => (a.nextDate + a.nextTime).localeCompare(b.nextDate + b.nextTime))
}

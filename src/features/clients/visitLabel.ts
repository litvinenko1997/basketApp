import type { Client } from '@/types/Client'
export function visitLabel(c: Client) {
  const days =
    c.schedule === 'Свои дни недели'
      ? c.weekdays?.join(', ')
      : c.schedule === 'Каждые N дней'
        ? 'Интервал в днях · ' + c.visitInterval
        : c.schedule
  return (c.visitType ?? 'Звонок') + ' · ' + days
}

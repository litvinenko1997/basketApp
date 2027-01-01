import { contactTime } from './contactTime'
import type { Client } from '@/types/Client'
import type { Order } from '@/types/Order'
import { shiftDate } from '../../shared/lib/shiftDate'
import { visitsToday } from './visitsToday'
import { posted } from '../orders/posted'
export function visitQueue(clients: Client[], orders: Order[], today: string, delivery?: string) {
  const covered = new Set(orders.filter(posted).map((o) => o.clientId + '|' + o.date))
  return clients
    .flatMap((c) => {
      const working = c.stage === 'Работает'
      if (delivery && !working) return []
      const lead = c.visitLead ?? 1
      const date = delivery ? shiftDate(delivery, -lead) : today,
        target = delivery ?? shiftDate(date, lead)
      const history = c.activities ?? []
      const postponed = history
        .filter(
          (a) =>
            a.visitDate &&
            a.visitDate <= date &&
            a.postponedTo &&
            (a.deliveryDate || a.result.startsWith('Перенос')),
        )
        .sort((a, b) => b.visitDate!.localeCompare(a.visitDate!))[0]
      const deferred = history.find((a) => a.visitDate && a.visitDate <= date && a.postponedTo)
      const due = !!(
        c.nextDate &&
        c.nextDate <= date &&
        !history.some((a) => a.visitDate && a.visitDate >= c.nextDate && a.visitDate <= date)
      )
      const scheduled = visitsToday([c], date).length > 0
      const required = working && (scheduled || postponed?.postponedTo === date)
      if (delivery && !required) return []
      if (!required && !due && !scheduled) return []
      if (covered.has(c.id + '|' + target) && (required || !due)) return []
      if (required) {
        if (
          history.some((a) =>
            a.deliveryDate
              ? a.deliveryDate === target
              : a.visitDate === date && a.result === 'Пропустил заказ',
          )
        )
          return []
        if (postponed?.postponedTo && postponed.postponedTo > date) return []
      } else {
        if (history.some((a) => a.visitDate === date)) return []
        if (deferred?.postponedTo && deferred.postponedTo > date && !due) return []
      }
      return [
        {
          client: c,time:contactTime(c,date,due ? c.nextTime||c.visitTime : c.visitTime)||c.nextTime||c.visitTime||'10:00',
          date,
          target,
          required,
          reason: due
            ? c.nextAction
            : (c.visitType ?? 'Звонок') +
              (postponed?.postponedTo === date ? ' после переноса' : ' по графику'),
        },
      ]
    })
    .sort(
      (a, b) =>
        Number(b.required) - Number(a.required) ||
        (a.client.route ?? '').localeCompare(b.client.route ?? '', 'ru', { numeric: true }) ||
        (a.client.stop ?? '').localeCompare(b.client.stop ?? '', 'ru', { numeric: true }),
    )
}

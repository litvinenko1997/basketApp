import { db } from '@/shared/db/db'
import type { Order } from '@/types/Order'
import { posted } from '@/entities/orders/posted'
import { shiftDate } from '@/shared/lib/shiftDate'
import { day } from '@/shared/lib/day'
export async function applyVisit(o: Order) {
  if (o.status === 'Отменён') return
  const c = await db.clients.get(o.clientId)
  if (!c) return
  const close =
    posted(o) && c.nextDate && c.nextDate <= day() && o.date === shiftDate(day(), c.visitLead ?? 1)
  if (!close && c.stage === 'Работает') return
  const result = 'Принята заявка № ' + o.number
  await db.clients.update(o.clientId, {
    stage: 'Работает',
    ...(close ? { nextDate: '', nextAction: '' } : {}),
    activities:
      c.activities.some((a) => a.result === result) && c.stage === 'Работает'
        ? c.activities
        : [
            {
              at: new Date().toISOString(),
              stage: 'Работает',
              result,
              event: 'order' as const,
              orderId: o.id,
            },
            ...c.activities,
          ],
  })
}

import { db } from '@/shared/db/db'
import { day } from '@/shared/lib/day'
import { Client } from '@/types/Client'
import { shiftDate } from '@/shared/lib/shiftDate'
import { shortDate } from '@/shared/lib/shortDate'
export async function finishVisit(
  id: string,
  date: string,
  result: 'Пропуск' | 'Перенос' | 'Связались',
  postponedTo = '',
  deliveryDate?: string,
) {
  if (postponedTo && postponedTo <= (date > day() ? date : day()))
    throw Error('Для переноса выберите более позднюю дату')
  if (
    (result === 'Перенос') !== !!postponedTo ||
    (result === 'Пропуск' && !deliveryDate) ||
    (deliveryDate && result === 'Связались')
  )
    throw Error('Выберите результат по поставке')
  await db.transaction('rw', db.clients, async () => {
    const c = await db.clients.get(id)
    if (
      !c ||
      c.activities.some((a) =>
        deliveryDate ? a.deliveryDate === deliveryDate : a.visitDate === date && !a.deliveryDate,
      )
    )
      throw Error('Список контактов изменился')
    if (deliveryDate && (c.stage !== 'Работает' || shiftDate(date, c.visitLead ?? 1) !== deliveryDate))
      throw Error('Проверьте статус и график клиента')
    const done = c.nextDate && c.nextDate <= date
    const entry = {
      visitDate: date,
      deliveryDate,
      at: new Date().toISOString(),
      stage: c.stage,
      result:
        result === 'Пропуск'
          ? 'Пропуск поставки на ' + shortDate(deliveryDate!)
          : postponedTo
            ? 'Звонок или визит перенесён на ' + shortDate(postponedTo)
            : result,
      postponedTo: postponedTo || undefined,
    }
    await db.clients.put(
      Client.parse({
        ...c,
        activities: [entry, ...c.activities],
        nextDate: postponedTo || (done ? '' : c.nextDate),
        nextTime: postponedTo ? c.nextTime || '10:00' : c.nextTime,
        nextAction: postponedTo ? c.nextAction || 'Связаться с клиентом' : done ? '' : c.nextAction,
      }),
    )
  })
}

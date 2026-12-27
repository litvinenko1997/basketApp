import type { ReturnRecord } from '@/types/ReturnRecord'
import type { Order } from '@/types/Order'
import { db } from '@/shared/db/db'
import { sum } from '@/shared/lib/sum'
import { cashRefund } from '@/entities/orders/cashRefund'
import { createDocument } from '@/features/pdf/createDocument'
export async function reconcileReturn(record: ReturnRecord, history: ReturnRecord[]) {
  if (record.resolution === 'Обмен') return []
  const credit = record.resolution === 'Скидка' ? (record.credit ?? 0) : 0
  if (
    record.resolution === 'Скидка' &&
    (!record.orderId || credit <= 0 || record.lines.some((l) => l.sourceId !== record.orderId))
  )
    throw Error('Для скидки выберите одну накладную и укажите сумму')
  const changes = []
  for (const id of new Set(record.lines.map((l) => l.sourceId))) {
    const before = id && (await db.orders.get(id))
    if (!before || before.clientId !== record.clientId) throw Error('Накладная не найдена')
    const after: Order = {
      ...before,
      adjustment: sum([before.adjustment ?? 0, credit]),
      total: sum([before.total, -credit]),
      refunded: cashRefund(before.id, [...history, record]),
    }
    const payable = sum([after.total, -(after.refunded ?? 0)])
    if (payable < 0) throw Error('Сумма скидок и денежных возвратов выше стоимости накладной')
    if (after.paid >= payable) after.status = 'Оплачен'
    changes.push({ before, after, invoice: await createDocument(after) })
  }
  return changes
}

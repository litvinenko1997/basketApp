import { outstanding } from '@/entities/orders/outstanding'
import { sum } from '@/shared/lib/sum'
import { ReturnRecord } from '@/types/ReturnRecord'
import { db } from '@/shared/db/db'
import { remaining } from '@/entities/orders/remaining'
import { posted } from '@/entities/orders/posted'
import { createDocument } from '@/features/pdf/createDocument'
export async function saveReturn(raw: ReturnRecord) {
  const record = ReturnRecord.parse(raw)
  const doc = await createDocument(record)
  const original = record.orderId ? await db.orders.get(record.orderId) : undefined
  const credit = record.credit ?? 0
  const adjusted =
    record.resolution === 'Скидка' && original
      ? {
          ...original,
          total: sum([original.total, -credit]),
          adjustment: sum([original.adjustment ?? 0, credit]),
        }
      : undefined
  if (
    record.resolution === 'Скидка' &&
    (!adjusted || credit <= 0 || record.lines.some((l) => l.sourceId !== record.orderId))
  )
    throw Error('Для скидки выберите одну накладную и укажите сумму')
  const corrected = adjusted ? await createDocument(adjusted) : undefined
  await db.transaction('rw', [db.orders, db.returns, db.products, db.invoices], async () => {
    const previous = await db.returns.where('clientId').equals(record.clientId).toArray()
    if (original && adjusted && corrected) {
      if (JSON.stringify(await db.orders.get(original.id)) !== JSON.stringify(original))
        throw Error('Накладная уже изменена')
      if (credit > sum([outstanding(original, previous), original.paid]))
        throw Error('Скидка превышает стоимость накладной с учётом возвратов')
      await db.orders.put(adjusted)
      await db.invoices.put(corrected)
      for (const summary of await db.invoices.where('kind').equals('summary').toArray())
        if (summary.orderIds.includes(original.id))
          await db.invoices.update(summary.id, { pdf: undefined, total: sum([summary.total, -credit]) })
    }
    if (record.resolution === 'Обмен') {
      if (!record.replacements?.length) throw Error('Выберите товар взамен')
      for (const l of record.replacements) {
        const p = await db.products.get(l.productId)
        if (
          !p?.active ||
          (p.stockMode === 'tracked' && p.stock < l.qty) ||
          (p.expires && p.expires < record.date)
        )
          throw Error('Для обмена нужен доступный товар в достаточном количестве')
        if (p.stockMode === 'tracked') await db.products.update(p.id, { stock: p.stock - l.qty })
      }
    }
    for (const line of record.lines) {
      const order = line.sourceId && (await db.orders.get(line.sourceId))
      if (!order || order.clientId !== record.clientId || !posted(order) || order.date > record.date)
        throw Error('Недоступная накладная')
      const source = order.lines.find((l) => l.productId === line.productId)
      if (!source || line.qty > remaining(order.id, source, previous).qty)
        throw Error('Количество уже изменилось, проверьте возврат')
      const product = await db.products.get(line.productId)
      if (product?.stockMode === 'tracked' && source.tracked !== false)
        await db.products.update(product.id, { stock: product.stock + line.qty })
    }
    await db.returns.add(record)
    await db.invoices.add(doc)
  })
}

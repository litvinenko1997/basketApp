import type { ReturnRecord } from '@/types/ReturnRecord'
import { db } from '@/shared/db/db'
import { day } from '@/shared/lib/day'
import { refreshSummaries } from '@/features/pdf/refreshSummaries'
import { reconcileReturn } from '@/features/returns/reconcileReturn'
import { createDocument } from '@/features/pdf/createDocument'
import { prepareReturn } from '@/features/returns/prepareReturn'
import { returnStock } from '@/features/returns/returnStock'
export async function saveReturn(raw: ReturnRecord, previous?: ReturnRecord) {
  if (!previous && raw.date !== day()) throw Error('День изменился. Откройте возврат заново.')
  const history = await db.returns.where('clientId').equals(raw.clientId).toArray()
  const old = history.find((r) => r.id === raw.id)
  if (JSON.stringify(old) !== JSON.stringify(previous))
    throw Error('Акт уже изменён. Откройте его заново.')
  const other = history.filter((r) => r.id !== raw.id)
  const ids = new Set([...raw.lines, ...(previous?.lines ?? [])].map((l) => l.sourceId))
  const orders = (await db.orders.where('clientId').equals(raw.clientId).toArray()).filter((o) =>
    ids.has(o.id),
  )
  const productIds = [
    ...new Set(
      [...raw.lines, ...(previous?.lines ?? []), ...(previous?.replacements ?? [])].map(
        (l) => l.productId,
      ),
    ),
  ]
  const products = (await db.products.bulkGet(productIds)).filter((p) => p !== undefined)
  const record = prepareReturn(raw, other, orders, products, previous)
  const doc = await createDocument(record)
  const changes = await reconcileReturn(orders, [...other, record])
  // Генерация PDF идёт вне транзакции. При записи повторно сверяем все задействованные документы.
  await db.transaction('rw', [db.orders, db.returns, db.products, db.invoices], async () => {
    const actual = await db.returns.where('clientId').equals(record.clientId).toArray()
    if (JSON.stringify(actual) !== JSON.stringify(history))
      throw Error('У клиента уже изменились возвраты. Откройте акт заново.')
    for (const id of productIds) {
      const p = await db.products.get(id)
      const before = products.find((x) => x.id === id)
      if (JSON.stringify(p) !== JSON.stringify(before))
        throw Error('Товар уже изменён. Повторите сохранение.')
      if (p?.stockMode !== 'tracked') continue
      const delta = returnStock(record, id) - returnStock(previous, id)
      const issued =
        record.replacements?.filter((l) => l.productId === id).reduce((n, l) => n + l.qty, 0) ?? 0
      const prior =
        previous?.replacements?.filter((l) => l.productId === id).reduce((n, l) => n + l.qty, 0) ?? 0
      if (p.stock + delta < 0 || issued > p.stock + prior)
        throw Error('Не хватает остатка для корректировки товара «' + p.name + '»')
      if (delta) await db.products.update(id, { stock: p.stock + delta })
    }
    for (const { before, after, invoice } of changes) {
      if (JSON.stringify(await db.orders.get(before.id)) !== JSON.stringify(before))
        throw Error('Заказ изменился. Откройте возврат заново.')
      await db.orders.put(after)
      await db.invoices.put(invoice)
      await refreshSummaries(before, after)
    }
    if (previous) await db.returns.put(record)
    else await db.returns.add(record)
    await db.invoices.put(doc)
  })
}

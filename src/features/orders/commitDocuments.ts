import type { Order } from '@/types/Order'
import type { prepareDocuments } from '@/features/orders/prepareDocuments'
import { db } from '@/shared/db/db'
import { refreshSummaries } from '@/features/pdf/refreshSummaries'
import { posted } from '@/entities/orders/posted'
export async function commitDocuments(
  ids: string[],
  originals: Order[],
  changes: Awaited<ReturnType<typeof prepareDocuments>>['changes'],
) {
  const actual = await db.orders.where('clientId').anyOf(ids).toArray()
  if (JSON.stringify(actual) !== JSON.stringify(originals))
    throw Error('Расчёты клиента изменились. Откройте документ заново.')
  if (changes.length)
    await db.invoices
      .where('kind')
      .equals('statement')
      .and((d) => ids.includes(d.clientId))
      .modify({ pdf: undefined })
  for (const { before, after, invoice } of changes) {
    if (before && posted(before)) await refreshSummaries(before, after)
    if(before?.invoiceDeleted)after.invoiceDeleted=true
    await db.orders.put(after)
    if(!after.invoiceDeleted)await db.invoices.put(invoice)
  }
}

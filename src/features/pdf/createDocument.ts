import { relatedActs } from './invoice/relatedActs'
import { documentMeta } from '@/features/pdf/documentMeta'
import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { db } from '@/shared/db/db'
export async function createDocument(entry: Order | ReturnRecord, records?: ReturnRecord[]) {
  const { buildInvoicePdf } = await import('./buildInvoicePdf')
  const invoice = documentMeta(entry)
  const { number, buyer, seller, total } = entry
  const base = { number, buyer, seller, total, date: invoice.date }
  if ('status' in entry) {
    invoice.pdf = await buildInvoicePdf({
      ...base,
      kind: 'order',
      order: entry,
      acts: await relatedActs([entry], records),
      title: 'Товарная накладная',
    })
  } else {
    const sources = (await db.orders.bulkGet(invoice.orderIds)).filter((o) => o !== undefined)
    invoice.pdf = await buildInvoicePdf({
      ...base,
      kind: 'return',
      record: entry,
      sources,
      title: 'Акт возврата',
    })
  }
  return invoice
}

import { relatedActs } from './invoice/relatedActs'
import { relatedReturns } from './invoice/relatedReturns'
import type { Order } from '@/types/Order'
import type { Invoice } from '@/types/Invoice'
import type { Client } from '@/types/Client'
import type { Settings } from '@/types/Settings'
import { toParty } from '@/shared/lib/toParty'
import { sum } from '@/shared/lib/sum'
import { day } from '@/shared/lib/day'
import { db } from '@/shared/db/db'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { findPeriodDocument } from './findPeriodDocument'
export async function createSummary(
  orders: Order[],
  client: Client,
  seller: Settings,
  period: string,
  prev?: Invoice,
) {
  if (!orders.length) throw Error('За выбранный период нет проведённых заказов')
  if (orders.some((o) => o.clientId !== client.id || !shipmentDay(o)))
    throw Error('Проверьте клиента и отгрузки сводной накладной')
  const { buildInvoicePdf } = await import('./buildInvoicePdf')
  const ordered = [...orders].sort(
    (a, b) => shipmentDay(a)!.localeCompare(shipmentDay(b)!) || a.number.localeCompare(b.number, 'ru'),
  )
  const total = sum(ordered.map((o) => o.total)),
    received = sum(ordered.map((o) => o.paid))
  const existing = prev ?? (await findPeriodDocument(client.id, 'summary', period))
  const buyer = prev?.buyer ?? toParty(client),
    issuer = prev?.seller ?? seller
  const doc: Invoice = {
    id: existing?.id ?? crypto.randomUUID(),
    date: prev?.date ?? day(),
    number: existing?.number ?? 'С-' + crypto.randomUUID().slice(0, 6).toUpperCase(),
    kind: 'summary',
    period,
    clientId: client.id,
    customer: buyer.name,
    total,
    orderIds: ordered.map((o) => o.id),
    status: 'Сводная',
    buyer,
    seller: issuer,
    received,
  }
  const related = await relatedReturns(ordered)
  doc.pdf = await buildInvoicePdf({
    kind: 'summary',
    orders: ordered,
    relatedReturns: related,
    acts: await relatedActs(ordered, related),
    period,
    title: 'Сводная накладная',
    number: doc.number,
    date: doc.date,
    buyer,
    seller: issuer,
    total,
  })
  await db.transaction('rw', [db.invoices, db.orders], async () => {
    const fresh = await db.orders.bulkGet(doc.orderIds)
    if (JSON.stringify(fresh) !== JSON.stringify(ordered))
      throw Error('Накладные изменились. Сформируйте сводную ещё раз.')
    if (!prev && (await findPeriodDocument(client.id, 'summary', period))?.id !== existing?.id)
      throw Error('Сводный документ изменился. Обновите список.')
    if (prev && !(await db.invoices.get(prev.id))) throw Error('Документ удалён')
    await db.invoices.put(doc)
  })
  return doc
}

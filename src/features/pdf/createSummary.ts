import { balance } from '@/entities/orders/balance'
import { transferred } from '@/entities/orders/transferred'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import type { Order } from '@/types/Order'
import type { Invoice } from '@/types/Invoice'
import type { Client } from '@/types/Client'
import type { Settings } from '@/types/Settings'
import { toParty } from '@/shared/lib/toParty'
import { sum } from '@/shared/lib/sum'
import { day } from '@/shared/lib/day'
import { shortDate } from '@/shared/lib/shortDate'
import { money } from '@/shared/lib/money'
import { db } from '@/shared/db/db'
export async function createSummary(
  orders: Order[],
  client: Client,
  seller: Settings,
  period: string,
  prev?: Invoice,
) {
  if (!orders.length) throw Error('За выбранный период нет проведённых заказов')
  const { buildInvoicePdf } = await import('./buildInvoicePdf')
  const doc: Invoice = prev ?? {
    id: crypto.randomUUID(),
    date: day(),
    number: 'С-' + crypto.randomUUID().slice(0, 6).toUpperCase(),
    kind: 'summary',
    period,
    clientId: client.id,
    customer: client.name,
    total: sum(orders.map((o) => o.total)),
    orderIds: orders.map((o) => o.id),
    status: 'Сводная',
    buyer: toParty(client),
    seller,
    received: sum(orders.map((o) => o.paid)),
  }
  doc.received = sum(orders.map((o) => o.paid))
  doc.total = sum(orders.map((o) => o.total))
  doc.pdf = await buildInvoicePdf({
    title: 'Сводная накладная № ' + doc.number,
    date: doc.date,
    buyer: doc.buyer ?? toParty(client),
    seller: doc.seller ?? seller,
    total: doc.total,
    payable: sum(orders.map((o) => Math.max(0, balance(o)))),
    payment:
      period +
      '   /   Заказов: ' +
      orders.length +
      '   /   Оплачено: ' +
      money(doc.received ?? sum(orders.map((o) => o.paid))),
    rows: orders.flatMap((o) =>
      o.lines.map((l) => ({
        ...l,
        name: '№ ' + o.number + ' от ' + shortDate(shipmentDay(o) ?? o.date) + '\n' + l.name,
      })),
    ),
    comment:
      'Скидки по актам: ' +
      money(sum(orders.map((o) => o.adjustment ?? 0))) +
      '. Денежные возвраты: ' +
      money(sum(orders.map((o) => o.refunded ?? 0))) +
      '. Зачтено с других накладных: ' +
      money(sum(orders.map((o) => Math.max(0, transferred(o))))) +
      '. Перенесено: ' +
      money(sum(orders.map((o) => Math.max(0, -transferred(o))))) +
      '.',
  })
  await db.invoices.put(doc)
  return doc
}

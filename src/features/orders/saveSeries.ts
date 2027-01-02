import { balance } from '@/entities/orders/balance'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import type { Cart } from '@/types/Cart'
import type { Client } from '@/types/Client'
import type { Settings } from '@/types/Settings'
import { db } from '@/shared/db/db'
import { makeOrder } from './makeOrder'
import { prepareDocuments } from './prepareDocuments'
import { commitDocuments } from './commitDocuments'
import { guardOrderChange } from './guardOrderChange'
import { reserveOrder } from './reserveOrder'
import { fulfilment } from '@/entities/catalog/fulfilment'
import { minimumFor } from '@/entities/orders/minimumFor'
import { posted } from '@/entities/orders/posted'
import { day } from '@/shared/lib/day'
import { shortDate } from '@/shared/lib/shortDate'
import { repriceLine } from '@/entities/orders/repriceLine'
import { Order } from '@/types/Order'
import { applyVisit } from '@/features/clients/applyVisit'
export async function saveSeries(
  cart: Cart,
  c: Client,
  settings: Settings,
  dates: string[],
  draft: boolean,
  repeatStep = 1,
  repeatUntil = dates.at(-1) ?? '',
  repeatWeekdays = false,
) {
  if (
    !dates.length ||
    dates.length > 366 ||
    dates[0] < day() ||
    dates.length !== new Set(dates).size ||
    cart.clientId !== c.id
  )
    throw Error('Проверьте даты повторения')
  const originals = await db.orders.where('clientId').equals(c.id).toArray()
  if (
    !draft &&
    c.blockCredit &&
    c.creditLimit !== undefined &&
    originals.filter((o) => shipmentDay(o)).reduce((s, o) => s + Math.max(0, balance(o)), 0) >=
      c.creditLimit
  )
    throw Error('Достигнут лимит задолженности клиента')
  const returnHistory = await db.returns.where('clientId').equals(c.id).toArray()
  const duplicates = dates.filter((d) => originals.some((o) => posted(o) && o.date === d))
  if (duplicates.length)
    throw Error(
      'У клиента уже есть заказ на ' +
        duplicates.map((d) => shortDate(d)).join(', ') +
        '. Измените период.',
    )
  const products = await db.products.bulkGet(cart.lines.map((l) => l.productId))
  if (!draft)
    for (const [i, p] of products.entries()) {
      if (p?.stockMode === 'tracked' && p.stock < cart.lines[i].qty * dates.length)
        throw Error(
          p.name +
            ' · на весь период нужно ' +
            cart.lines[i].qty * dates.length +
            ' ' +
            p.unit +
            ', в наличии ' +
            p.stock,
        )
    }
  if (new Set(cart.lines.map((l) => l.productId)).size !== cart.lines.length)
    throw Error('Повторяющиеся позиции')
  const seriesId = crypto.randomUUID()
  const copies = dates.map((date) => {
    const lines = cart.lines.map((l, i) => {
      const p = products[i]
      if (!p?.active || l.unit !== p.unit || l.qty % p.pack || l.qty % l.pack)
        throw Error('Проверьте доступность и упаковку товара ' + l.name)
      return fulfilment(repriceLine(l, l.qty, cart.discount), p, date)
    })
    const o = Order.parse({
      ...makeOrder({ ...cart, date, lines }, c, settings, draft ? 'Черновик' : 'Подтверждён'),
      repeat: {
        seriesId,
        step: repeatStep,
        until: repeatUntil,
        weekdays: repeatWeekdays,
      },
    })
    guardOrderChange(o, undefined, 'edit')
    if (!draft && o.total < minimumFor(settings, c)) throw Error('Сумма меньше минимального заказа')
    return o
  })
  const prepared = await prepareDocuments(originals, copies, returnHistory)
  await db.transaction('rw', db.tables, async () => {
    if (JSON.stringify(await db.clients.get(c.id)) !== JSON.stringify(c))
      throw Error('Данные клиента изменились')
    if (
      JSON.stringify(await db.returns.where('clientId').equals(c.id).toArray()) !==
      JSON.stringify(returnHistory)
    )
      throw Error('Возвраты клиента изменились. Откройте заявку заново.')
    if (
      JSON.stringify(await db.products.bulkGet(cart.lines.map((l) => l.productId))) !==
      JSON.stringify(products)
    )
      throw Error('Изменились товары или остатки')
    for (const copy of copies) await reserveOrder(copy)
    await commitDocuments([c.id], originals, prepared.changes)
    for (const record of prepared.returns) {
      const before = returnHistory.find((item) => item.id === record.id)
      if (before && JSON.stringify(before) !== JSON.stringify(record)) await db.returns.put(record)
    }
    for (const o of copies) await applyVisit(o)
    await db.settings.delete('workspace')
  })
  return copies[0]
}

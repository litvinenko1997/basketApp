import { ReturnRecord } from '@/types/ReturnRecord'
import type { Order } from '@/types/Order'
import type { Product } from '@/types/Product'
import { remaining } from '@/entities/orders/remaining'
import { returnLine } from '@/entities/orders/returnLine'
import { linkedReturn } from '@/entities/orders/linkedReturn'
import { returnable } from '@/entities/orders/returnable'
import { sum } from '@/shared/lib/sum'
import { snapshotLine } from '@/entities/orders/snapshotLine'
import { posted } from '@/entities/orders/posted'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { returnEligibility } from '@/entities/orders/returnEligibility'
export function prepareReturn(
  raw: ReturnRecord,
  history: ReturnRecord[],
  orders: Order[],
  products: Product[],
  previous?: ReturnRecord,
) {
  const record = ReturnRecord.parse(raw)
  if (
    previous &&
    (previous.id !== record.id ||
      previous.number !== record.number ||
      (previous.orderId && previous.orderId !== record.orderId) ||
      previous.clientId !== record.clientId ||
      previous.date !== record.date)
  )
    throw Error('Нельзя изменить реквизиты акта')
  if (!previous && !record.deliveryMode) record.deliveryMode = 'nextOrder'
  if (!previous && record.deliveryMode === 'delivered')
    throw Error('Новый возврат нельзя отметить уже доставленным')
  if (record.deliveryMode === 'standalone') {
    if (!record.deliveryDate || record.deliveryDate < record.date)
      throw Error('Выберите дату отдельной доставки не раньше даты акта')
  } else if (record.deliveryMode !== 'delivered') delete record.deliveryDate
  if (record.settlementOrderId) {
    const target = orders.find((order) => order.id === record.settlementOrderId)
    if (
      !target ||
      target.clientId !== record.clientId ||
      !posted(target) ||
      (shipmentDay(target) && previous?.settlementOrderId !== target.id)
    )
      throw Error('Выберите подтверждённую заявку клиента, которая ещё не отгружена')
  }
  const legacy = previous && !previous.orderId && new Set(previous.lines.map((l) => l.sourceId)).size > 1
  if (!record.orderId && !legacy) throw Error('Выберите исходную накладную')
  const seen = new Set<string>()
  record.lines = record.lines.map((line) => {
    const order = orders.find((o) => o.id === line.sourceId)
    if (
      !order ||
      !returnable(order, record.clientId, record.date) ||
      (record.orderId
        ? order.id !== record.orderId
        : !previous?.lines.some((l) => l.sourceId === order.id))
    )
      throw Error('Возврат возможен только по отгруженной накладной этого клиента')
    const source = order.lines.find((l) => l.productId === line.productId)
    if (!source || line.sku !== source.sku) throw Error('Такого товара нет в накладной')
    const shipped = shipmentDay(order)
    if (!shipped || (record.resolution === 'Обмен' && !returnEligibility(source, shipped, record.date).eligible))
      throw Error('Срок хранения товара ещё не истёк')
    const key = JSON.stringify([order.id, source.productId])
    if (seen.has(key)) throw Error('В акте повторяется один и тот же товар')
    seen.add(key)
    const other = linkedReturn(history, order.id, source.productId)
    const available = remaining(order.id, source, history).qty
    if (
      other &&
      available === 0 &&
      !previous?.lines.some((l) => l.sourceId === order.id && l.productId === source.productId)
    )
      throw Error('Товар уже возвращали. Измените акт № ' + other.number)
    if (line.qty > available) throw Error('Количество больше отгруженного')
    return returnLine(order.id, source, line.qty, history)
  })
  record.total = sum(record.lines.map((l) => l.lineTotal))
  if (record.resolution === 'Скидка') {
    if (
      !record.orderId ||
      ((!record.credit || record.credit <= 0) &&
        (record.discountRate === undefined || record.discountRate <= 0))
    )
      throw Error('Укажите сумму скидки на одну накладную')
  } else {
    record.credit = 0
    delete record.discountRate
  }
  if (record.resolution === 'Обмен') {
    record.replacements = record.lines.map((line) => {
      const p = products.find((item) => item.id === line.productId)
      if (
        !p ||
        !p.active ||
        p.exchange === false ||
        p.unit !== line.unit ||
        (p.produced && p.produced > record.date) ||
        (p.expires && p.expires < record.date)
      )
        throw Error('Для обмена нужен доступный товар с действующим сроком годности')
      return { ...snapshotLine(p, line.qty), tracked: p.stockMode === 'tracked' }
    })
  } else delete record.replacements
  return record
}

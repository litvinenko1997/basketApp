import type { ReturnRecord } from '@/types/ReturnRecord'
import type { Order } from '@/types/Order'
import { shortDate } from '@/shared/lib/shortDate'
import { pdfMoney } from './pdfMoney'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'

export function addRelatedAct(
  details: Map<string, string[]>,
  added: Set<string>,
  orderId: string,
  act: ReturnRecord,
  included: boolean,
  order: Order,
) {
  const key = JSON.stringify([orderId, act.id])
  if (added.has(key)) return
  added.add(key)
  const resolution = act.resolution ?? 'Возврат денег'
  const amount = pdfMoney(returnSettlementAmount(act, order))
  const returned = act.lines.map((line) => line.name + ' × ' + line.qty + ' ' + line.unit).join(', ')
  const replacements = act.replacements?.length
    ? ' · выдано взамен ' +
      act.replacements.map((line) => line.name + ' × ' + line.qty + ' ' + line.unit).join(', ')
    : ''
  const items = details.get(orderId) ?? []
  items.push(
    (included ? 'Приложён акт № ' : 'Акт № ') +
      act.number +
      ' от ' +
      shortDate(act.date) +
      '    ·    ' +
      resolution +
      '    −' +
      amount +
      '    ·    возвращено ' +
      returned +
      replacements,
  )
  details.set(orderId, items)
}

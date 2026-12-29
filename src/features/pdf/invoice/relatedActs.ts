import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { addRelatedAct } from './addRelatedAct'
export async function relatedActs(orders: Order[], supplied?: ReturnRecord[]) {
  const numbers = new Map(orders.map((o) => [o.id, o]))
  const records = supplied ?? []
  const details = new Map<string, string[]>()
  const added = new Set<string>()
  for (const act of [...records].sort(
    (a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number, 'ru'),
  )) {
    const targetId = act.settlementOrderId ?? act.orderId
    const order = targetId ? numbers.get(targetId) : undefined
    if (!order || order.clientId !== act.clientId) continue
    addRelatedAct(
      details,
      added,
      order.id,
      act,
      order.includedReturnIds?.includes(act.id) ?? false,
      order,
    )
  }
  for (const order of orders) {
    for (const id of order.includedReturnIds ?? []) {
      const act = records.find((record) => record.id === id)
      if (!act || act.clientId !== order.clientId)
        throw Error('Выбранный акт возврата не найден у клиента')
      addRelatedAct(details, added, order.id, act, true, order)
    }
  }
  return details
}

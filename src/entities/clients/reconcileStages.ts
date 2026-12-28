import type { Client } from '@/types/Client'
import type { Order } from '@/types/Order'
export function reconcileStages(clients: Client[], orders: Order[]) {
  const last = new Map<string, string>()
  for (const o of orders)
    if (o.status !== 'Отменён' && o.created > (last.get(o.clientId) ?? ''))
      last.set(o.clientId, o.created)
  return clients.map((c) => {
    const when = last.get(c.id)
    if (
      !when ||
      !['Знакомство', 'Выдан образец', 'Переговоры'].includes(c.stage) ||
      c.activities?.some((a) => a.at >= when)
    )
      return c
    return { ...c, stage: 'Работает' }
  })
}

import type { Cart } from '@/types/Cart'
import type { Order } from '@/types/Order'
import { repriceLine } from '@/entities/orders/repriceLine'
import { sum } from '@/shared/lib/sum'
import { saveOrder } from './saveOrder'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export async function mergeCart(cart: Cart, o: Order) {
  if (
    o.clientId !== cart.clientId ||
    o.date !== cart.date ||
    o.paid ||
    shipmentDay(o) ||
    o.repeat ||
    o.discount !== cart.discount ||
    o.status !== 'Подтверждён' ||
    o.includedReturnIds?.length
  )
    throw Error('Проверьте условия и возвраты в заявке')
  const lines = [...o.lines]
  for (const l of cart.lines) {
    const i = lines.findIndex((p) => p.productId === l.productId)
    if (i < 0) {
      lines.push(l)
      continue
    }
    if (lines[i].priceAtOrder !== l.priceAtOrder || l.pack !== lines[i].pack)
      throw Error('Цены или упаковки различаются. Оформите отдельно.')
    lines[i] = repriceLine(lines[i], l.qty + lines[i].qty, o.discount)
  }
  await saveOrder(
    {
      ...o,
      lines,
      total: sum([...lines.map((l) => l.lineTotal), -(o.adjustment ?? 0)]),
      comment: [o.comment, cart.comment].filter(Boolean).join(' · '),
    },
    o,
    'edit',
    undefined,
    true,
  )
}

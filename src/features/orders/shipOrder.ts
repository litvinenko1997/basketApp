import type { Order } from '@/types/Order'
import { saveOrder } from '@/features/orders/saveOrder'
import { day } from '@/shared/lib/day'
export async function shipOrder(
  order: Order,
  paid = order.paid,
  split?: Parameters<typeof saveOrder>[3],
  proof?: string,
) {
  if (!Number.isFinite(paid) || paid < order.paid || paid > order.total)
    throw Error('Проверьте оплату при отгрузке')
  await saveOrder(
    { ...order, proof: proof || undefined, paid, shippedOn: day(), status: 'Отгружен' },
    order,
    'ship',
    split,
  )
}

import type { Order } from '@/types/Order'
import { saveOrder } from '@/features/orders/saveOrder'
import { day } from '@/shared/lib/day'
export async function shipOrder(order: Order) {
  await saveOrder({ ...order, shippedOn: day(), status: 'Отгружен' }, order, 'ship')
}

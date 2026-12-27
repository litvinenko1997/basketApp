import type { Order } from '@/types/Order'
export function posted(order: Order) {
  return order.status !== 'Черновик' && order.status !== 'Отменён'
}

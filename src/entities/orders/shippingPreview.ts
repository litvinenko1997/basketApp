import type { Order } from '@/types/Order'
import { allocateCredits } from '@/entities/orders/allocateCredits'
export function shippingPreview(orders: Order[], order: Order, today: string) {
  return allocateCredits([
    ...orders.filter((o) => o.clientId === order.clientId && o.id !== order.id),
    { ...order, shippedOn: today },
  ]).at(-1)!
}

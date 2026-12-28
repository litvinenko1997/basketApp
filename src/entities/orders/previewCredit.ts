import type { Order } from '@/types/Order'
import { allocateCredits } from '@/entities/orders/allocateCredits'
import { transferred } from '@/entities/orders/transferred'
import { posted } from '@/entities/orders/posted'
import { balance } from '@/entities/orders/balance'
export function previewCredit(orders: Order[], order: Order) {
  const group = orders.filter((o) => o.clientId === order.clientId && o.id !== order.id)
  if (!group.some((o) => posted(o) && (o.transfers?.length || balance(o) < 0))) return 0
  return Math.max(0, transferred(allocateCredits([...group, order]).at(-1)!))
}

import type { Order } from '@/types/Order'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export function returnable(order: Order, clientId: string, date: string) {
  const shipped = shipmentDay(order)
  return (
    order.clientId === clientId &&
    !!shipped &&
    shipped <= date &&
    order.lines.length > 0
  )
}

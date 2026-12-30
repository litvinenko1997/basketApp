import type { Order } from '@/types/Order'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { returnEligibility } from '@/entities/orders/returnEligibility'
export function returnable(order: Order, clientId: string, date: string) {
  const shipped = shipmentDay(order)
  return (
    order.clientId === clientId &&
    !!shipped &&
    shipped <= date &&
    order.lines.some((line) => returnEligibility(line, shipped, date).eligible)
  )
}

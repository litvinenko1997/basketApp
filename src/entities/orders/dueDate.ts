import type { Order } from '@/types/Order'
import { shiftDate } from '@/shared/lib/shiftDate'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export function dueDate(o: Order) {
  return shiftDate(shipmentDay(o) ?? o.date, o.days)
}

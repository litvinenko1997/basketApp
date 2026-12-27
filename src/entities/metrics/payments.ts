import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { dueDate } from '@/entities/orders/dueDate'
import { outstanding } from '@/entities/orders/outstanding'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { sum } from '@/shared/lib/sum'
export function payments(orders: Order[], returns: ReturnRecord[], today: string) {
  const shipped = orders.filter(shipmentDay)
  const balances = shipped.map((order) => ({ amount: outstanding(order, returns), due: dueDate(order) }))
  const unpaid = balances.filter((row) => row.amount > 0)
  const debt = sum(unpaid.map((row) => row.amount))
  const overdue = sum(unpaid.filter((row) => row.due < today).map((row) => row.amount))
  const credit = sum(balances.filter((row) => row.amount < 0).map((row) => -row.amount))
  const paid = sum(shipped.map((o) => o.paid))
  const share = shipped.length
    ? Math.round(((shipped.length - unpaid.length) * 100) / shipped.length)
    : 0
  return { debt, overdue, credit, paid, share }
}

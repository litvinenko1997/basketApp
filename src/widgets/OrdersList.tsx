import type { Order } from '@/types/Order'
import { useData } from '@/shared/db/useData'
import { Empty } from '@/shared/ui/Empty'
import { OrderRow } from '@/entities/orders/OrderRow'
export function OrdersList({ orders, visits }: { orders: Order[]; visits?: Map<string, string> }) {
  const clients = new Map(useData().clients.map((c) => [c.id, c]))
  return orders.length ? (
    <div className="ordersList slimOrders">
      {orders.map((o) => (
        <OrderRow key={o.id} order={o} visit={visits?.get(o.id)} client={clients.get(o.clientId)} />
      ))}
    </div>
  ) : (
    <Empty text="Заявок за этот период пока нет" />
  )
}

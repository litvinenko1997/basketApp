import { shipmentDay } from '@/entities/orders/shipmentDay'
import type { Order } from '@/types/Order'
import { Tag } from '@/shared/ui/Tag'
import { Empty } from '@/shared/ui/Empty'
import { shortDate } from '@/shared/lib/shortDate'
import { money } from '@/shared/lib/money'
import { ChevronRight } from 'lucide-react'
export function OrdersList({ orders }: { orders: Order[] }) {
  return orders.length ? (
    <div className="ordersList">
      <div className="orderRow orderHead">
        <span>Номер</span>
        <span>Клиент</span>
        <span>Дата</span>
        <span>Статус</span>
        <span>Сумма</span>
      </div>
      {orders.map((o) => (
        <a href={'#/orders/' + o.id} className="orderRow" key={o.id}>
          <b>№ {o.number}</b>
          <strong>{o.buyer.name}</strong>
          <span>{shortDate(shipmentDay(o) ?? o.date)}</span>
          <Tag value={o.status} />
          <strong>{money(o.total)}</strong>
          <ChevronRight size={17} />
        </a>
      ))}
    </div>
  ) : (
    <Empty text="Заявок за этот период пока нет" />
  )
}

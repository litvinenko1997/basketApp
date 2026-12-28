import type { Order } from '@/types/Order'
import { orderMilestones } from '@/entities/orders/orderMilestones'
export function OrderTimeline({ order }: { order: Order }) {
  return (
    <dl className="orderTimeline">
      {orderMilestones(order)
        .dates.filter(([, value]) => value !== '—')
        .map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
    </dl>
  )
}

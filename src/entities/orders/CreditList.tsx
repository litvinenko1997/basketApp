import type { Order } from '@/types/Order'
import { money } from '@/shared/lib/money'
export function CreditList({ order }: { order: Order }) {
  return (
    <>
      {order.transfers?.map((t) => (
        <a className="row spread link wrap" href={'#/orders/' + t.id} key={t.id}>
          <span>
            {t.amount > 0 ? 'Зачёт возврата из № ' : 'Зачтено в № '}
            {t.number}
          </span>
          <b>{money(Math.abs(t.amount))}</b>
        </a>
      ))}
    </>
  )
}

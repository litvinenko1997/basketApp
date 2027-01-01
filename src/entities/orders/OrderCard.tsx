import type { ReactNode } from 'react'
import type { Order } from '@/types/Order'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { Tag } from '@/shared/ui/Tag'
import { Repeat } from 'lucide-react'

export function OrderCard({
  title,
  deliveryDate,
  address,
  status,
  amount,
  cancellationReason,
  repeat,
  payment,
  className = '',
  children,
}: {
  title: ReactNode
  deliveryDate: string
  address?: string
  status: string
  amount: number
  cancellationReason?: string
  repeat?: NonNullable<Order['repeat']>
  payment?: { remaining: number }
  className?: string
  children?: ReactNode
}) {
  return (
    <article className={`panel clientHistoryCard clientOrderCard ${className}`}>
      <div className="row spread clientOrderCardHeading">
        <div className="clientOrderCardInformation">
          {title}
          <small>Доставка · {shortDate(deliveryDate)}</small>
        </div>
        <div className="clientOrderCardStatus">
          <b>{money(amount)}</b>
          {payment && payment.remaining > 0 && (
            <small className="clientOrderCardDebt">Долг · {money(payment.remaining)}</small>
          )}
          <Tag value={status} />
        </div>
      </div>
      {address && <small className="clientOrderCardAddress">{address}</small>}
      {repeat && (
        <small aria-label="Повторяющаяся заявка">
          <Repeat size={14} /> Повтор · каждые {repeat.step} дн.
        </small>
      )}
      {cancellationReason && (
        <small className="warning">Причина отмены · {cancellationReason}</small>
      )}
      {children}
    </article>
  )
}

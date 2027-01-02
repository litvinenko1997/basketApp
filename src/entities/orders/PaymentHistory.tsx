import type { Order } from '@/types/Order'
import { shortDate } from '@/shared/lib/shortDate'
import { money } from '@/shared/lib/money'
import { round } from '@/shared/lib/round'
export function PaymentHistory({ order }: { order: Order }) {
  const log = order.paymentChanges ?? []
  const earlier = log[0]?.before ?? order.paid
  if (!earlier && !log.length) return null
  return (
    <details className="paymentHistory">
      <summary>История оплат</summary>
      {earlier > 0 && (
        <div className="item">
          <small>До начала учёта дат</small>
          <b>{money(earlier)}</b>
        </div>
      )}
      {[...log].reverse().map((entry, i) => (
        <div className="item" key={i}>
          <div>
            {shortDate(entry.date)}
            {entry.split && (
              <small>
                Наличные {money(entry.split.cash)} · Перевод {money(entry.split.transfer)} · Счёт{' '}
                {money(entry.split.bank)}
              </small>
            )}
            <small>Стало {money(entry.after)}</small>
          </div>
          <b className={entry.after < entry.before ? 'danger' : 'success'}>
            {entry.after > entry.before ? '+' : ''}
            {money(round(entry.after - entry.before))}
          </b>
        </div>
      ))}
    </details>
  )
}

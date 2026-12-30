import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { ArrowLeftRight, DollarSign, Percent } from 'lucide-react'
import { money } from '@/shared/lib/money'
import { returnSettlementAmount } from './returnSettlementAmount'
import { returnQuantitySummary } from './returnQuantitySummary'

export function ReturnMarker({
  order,
  record,
}: {
  order: Order
  record: ReturnRecord
}) {
  const resolution = record.resolution ?? 'Возврат денег'
  const quantity = returnQuantitySummary(record.lines)
  const amount = returnSettlementAmount(record, order)
  const label =
    resolution === 'Возврат денег' ? 'Возврат' : resolution === 'Обмен' ? 'Обмен' : 'Скидка'
  const accessibleLabel =
    resolution === 'Возврат денег'
      ? 'Возврат $'
      : resolution === 'Скидка'
        ? 'Скидка %'
        : 'Обмен'
  return (
    <span
      className="orderReturnIcon"
      title={label + ' · ' + quantity + ' · ' + money(amount)}
      aria-label={accessibleLabel + ' · ' + quantity}
    >
      {resolution === 'Обмен' ? (
        <ArrowLeftRight />
      ) : resolution === 'Скидка' ? (
        <Percent />
      ) : (
        <DollarSign />
      )}
      <span>{label}</span>
      <span>{quantity}</span>
      {resolution === 'Скидка' && <span>{record.discountRate ? record.discountRate + '%' : money(record.credit ?? 0)}</span>}
    </span>
  )
}

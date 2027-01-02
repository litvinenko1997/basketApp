import type { ReactNode } from 'react'
import { ChevronDown, ArrowLeftRight, Percent, DollarSign } from 'lucide-react'
import type { ClientReturnRequest } from '@/types/ClientReturnRequest'
import type { Order } from '@/types/Order'
import { money } from '@/shared/lib/money'
import { moscowDay } from '@/shared/lib/moscowDay'
import { shortDate } from '@/shared/lib/shortDate'
import { Tag } from '@/shared/ui/Tag'

export function ReturnRequestRow({
  request,
  order,
  buyer,
  children,
}: {
  request: ClientReturnRequest
  order?: Order
  buyer?: { name: string; address?: string }
  children?: ReactNode
}) {
  const lines = request.items.map((item) => {
    const line = order?.lines.find((l) => l.productId === item.productId)
    return {
      ...item,
      name: line?.name ?? item.productId,
      unit: line?.unit ?? 'шт.',
      amount: line?.qty ? (line.lineTotal * item.qty) / line.qty : undefined,
    }
  })
  const swap = request.resolution === 'Обмен',
    discount = request.resolution === 'Скидка'
  const invoice = order ? 'Накладная № ' + order.number : 'Накладная не найдена'
  const date = shortDate(moscowDay(request.createdAt))
  return (
    <details className="returnRequest">
      <summary className="returnEntry">
        <div className="rowTitle">
          <b>{buyer ? buyer.name : invoice}</b>
          {buyer?.address && <small>{buyer.address}</small>}
          <small>{buyer ? invoice : date + ' · ' + request.reason}</small>
        </div>
        <div className="salesAmount">
          {buyer ? (
            <span className={'tag ' + (swap ? 'blue' : discount ? 'amber' : '')}>
              {swap ? <ArrowLeftRight /> : discount ? <Percent /> : <DollarSign />}
              {swap ? 'Обмен' : discount ? 'Скидка' : 'Возврат'}
            </span>
          ) : (
            <Tag value={request.status === 'rejected' ? 'Отказано' : 'Ожидает обработки'} />
          )}
          {lines.every((l) => l.amount !== undefined) && (
            <b>{money(lines.reduce((sum, l) => sum + (l.amount ?? 0), 0))}</b>
          )}
        </div>
        <ChevronDown size={16} />
        {request.rejectionReason && (
          <small className="warning">Причина отказа · {request.rejectionReason}</small>
        )}
      </summary>
      <div className="stack requestDetails">
        <small>{buyer ? date + ' · ' + request.reason : request.resolution}</small>
        {request.comment && <p>{request.comment}</p>}
        {lines.map((l) => (
          <div key={l.productId} className="row spread">
            <span>
              {l.name} · {l.qty} {l.unit}
            </span>
            {l.amount !== undefined && <b>{money(l.amount)}</b>}
          </div>
        ))}
        {children}
      </div>
    </details>
  )
}

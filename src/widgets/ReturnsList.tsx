import type { ReturnRecord } from '@/types/ReturnRecord'
import { money } from '@/shared/lib/money'
import { Empty } from '@/shared/ui/Empty'
import { ArrowLeftRight, Percent, DollarSign, ChevronRight } from 'lucide-react'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'
import { shortDate } from '@/shared/lib/shortDate'
import type { Client } from '@/types/Client'
import type { Order } from '@/types/Order'
export function ReturnsList({
  records,
  clients: clientRows,
  orders,
  readOnly = false,
  onOpen,
}: {
  records: ReturnRecord[]
  clients: Pick<Client, 'id' | 'name' | 'address'>[]
  orders: Order[]
  readOnly?: boolean
  onOpen?: (id: string) => void
}) {
  const clients = new Map(clientRows.map((c) => [c.id, c]))
  return records.length ? (
    <div className="returnList slimReturns">
      {records.map((r) => {
        const c = clients.get(r.clientId),
          kind = r.resolution ?? 'Возврат денег',
          swap = kind === 'Обмен',
          discount = kind === 'Скидка',
          settlementOrder = orders.find((o) => o.id === r.settlementOrderId),
          sourceOrder = orders.find((o) => o.id === r.orderId),
          applied = settlementOrder ? returnSettlementAmount(r, settlementOrder) : undefined
        const content = (
          <>
            <div className="rowTitle">
              <b>{readOnly ? `Возврат № ${r.number}` : (c?.name ?? r.buyer.name)}</b>
              <small>{readOnly ? shortDate(r.date) : (c?.address ?? r.buyer.address)}</small>
              {readOnly && <small>{r.reason}</small>}
              {readOnly && sourceOrder && <small>Исходная накладная № {sourceOrder.number}</small>}
              <small>
                {settlementOrder
                  ? 'Накладная № ' + settlementOrder.number
                  : r.deliveredOn || r.deliveryMode === 'delivered'
                    ? 'Доставлен · ожидает накладную'
                    : 'Ожидает накладную'}
              </small>
            </div>
            <div className="salesAmount">
              <span className={'tag ' + (swap ? 'blue' : discount ? 'amber' : '')}>
                {swap ? <ArrowLeftRight /> : discount ? <Percent /> : <DollarSign />}
                {swap ? 'Обмен' : discount ? 'Скидка' : 'Возврат'}
              </span>
              <b>
                {applied !== undefined
                  ? '−' + money(applied)
                  : discount && r.discountRate !== undefined
                    ? r.discountRate + '%'
                    : money(discount ? (r.credit ?? 0) : r.total)}
              </b>
            </div>
            {(!readOnly || onOpen) && <ChevronRight size={15} />}
          </>
        )
        return readOnly && onOpen ? (
          <button
            type="button"
            className="returnEntry clientAct"
            key={r.id}
            onClick={() => onOpen(r.id)}
          >
            {content}
          </button>
        ) : readOnly ? (
          <article className="returnEntry" key={r.id}>
            {content}
          </article>
        ) : (
          <a className="returnEntry" key={r.id} href={'#/returns/' + r.id}>
            {content}
          </a>
        )
      })}
    </div>
  ) : (
    <Empty text="Возвратов нет" />
  )
}

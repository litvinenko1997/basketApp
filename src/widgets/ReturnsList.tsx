import type { ReturnRecord } from '@/types/ReturnRecord'
import { money } from '@/shared/lib/money'
import { Empty } from '@/shared/ui/Empty'
import { ArrowLeftRight, Percent, DollarSign, ChevronRight } from 'lucide-react'
import { useData } from '@/shared/db/useData'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'
export function ReturnsList({ records }: { records: ReturnRecord[] }) {
  const { clients: clientRows, orders } = useData()
  const clients = new Map(clientRows.map((c) => [c.id, c]))
  return records.length ? (
    <div className="returnList slimReturns">
      {records.map((r) => {
        const c = clients.get(r.clientId),
          kind = r.resolution ?? 'Возврат денег',
          swap = kind === 'Обмен',
          discount = kind === 'Скидка',
          settlementOrder = orders.find((o) => o.id === r.settlementOrderId),
          applied = settlementOrder ? returnSettlementAmount(r, settlementOrder) : undefined
        return (
          <a className="returnEntry" key={r.id} href={'#/returns/' + r.id}>
            <div className="rowTitle">
              <b>{c?.name ?? r.buyer.name}</b>
              <small>{c?.address ?? r.buyer.address}</small>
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
            <ChevronRight size={15} />
          </a>
        )
      })}
    </div>
  ) : (
    <Empty text="Возвратов нет" />
  )
}

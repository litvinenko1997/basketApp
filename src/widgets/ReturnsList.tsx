import type { ReturnRecord } from '@/types/ReturnRecord'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { Empty } from '@/shared/ui/Empty'
import { ArrowLeftRight, Percent, Banknote, ChevronRight } from 'lucide-react'
import { useData } from '@/shared/db/useData'
export function ReturnsList({ records }: { records: ReturnRecord[] }) {
  const clients = new Map(useData().clients.map((c) => [c.id, c]))
  return records.length ? (
    <div className="returnList slimReturns">
      {records.map((r) => {
        const c = clients.get(r.clientId),
          kind = r.resolution ?? 'Возврат денег',
          swap = kind === 'Обмен',
          discount = kind === 'Скидка'
        return (
          <a className="returnEntry" key={r.id} href={'#/returns/' + r.id}>
            <div className="rowTitle">
              <b>{c?.name ?? r.buyer.name}</b>
              <small>{c?.address ?? r.buyer.address}</small>
              <small>
                {r.lines[0].name} × {r.lines[0].qty} {r.lines[0].unit}
                {r.lines.length > 1 ? ' и ещё ' + (r.lines.length - 1) : ''} · {r.reason}
              </small>
              <small>
                № {r.number} · {shortDate(r.date)}
              </small>
            </div>
            <div className="salesAmount">
              <span className={'tag ' + (swap ? 'blue' : discount ? 'amber' : '')}>
                {swap ? <ArrowLeftRight /> : discount ? <Percent /> : <Banknote />}
                {kind}
              </span>
              <b>
                {discount ? '−' : ''}
                {money(discount ? (r.credit ?? 0) : r.total)}
              </b>
              {swap && <small>Без вычета</small>}
              {discount && <small>По акту {money(r.total)}</small>}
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

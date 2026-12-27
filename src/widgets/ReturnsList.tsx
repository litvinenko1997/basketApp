import type { ReturnRecord } from '@/types/ReturnRecord'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { Empty } from '@/shared/ui/Empty'
import { ChevronRight } from 'lucide-react'
export function ReturnsList({ records }: { records: ReturnRecord[] }) {
  return records.length ? (
    <div>
      {records.map((r) => (
        <a href={'#/returns/' + r.id} key={r.id} className="item">
          <div className="grow">
            <b>{r.buyer.name}</b>
            <small>
              № {r.number} · {shortDate(r.date)} · {r.resolution ?? 'Возврат денег'} · {r.reason}
            </small>
          </div>
          <b>{money(r.total)}</b>
          <ChevronRight size={17} />
        </a>
      ))}
    </div>
  ) : (
    <Empty text="Возвратов нет" />
  )
}

import type { ReturnRecord } from '@/types/ReturnRecord'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { Empty } from '@/shared/ui/Empty'
import { ChevronRight, Undo2 } from 'lucide-react'
export function ReturnsList({ records }: { records: ReturnRecord[] }) {
  return records.length ? (
    <div className="returnList">
      {records.map((r) => (
        <a href={'#/returns/' + r.id} key={r.id} className="item">
          <span className="returnGlyph">
            <Undo2 size={18} />
          </span>
          <div className="grow">
            <b>{r.buyer.name}</b>
            <small>
              № {r.number} · {shortDate(r.date)}
            </small>
            <small>
              {r.resolution ?? 'Возврат денег'} · {r.reason}
            </small>
          </div>
          <b>{money(r.total)}</b>
          <ChevronRight size={16} />
        </a>
      ))}
    </div>
  ) : (
    <Empty text="Возвратов нет" />
  )
}

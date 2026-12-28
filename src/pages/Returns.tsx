import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { matches } from '@/shared/lib/matches'
import { Search } from '@/shared/ui/Search'
import { ReturnsList } from '@/widgets/ReturnsList'
import { Plus } from 'lucide-react'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
export function Returns() {
  const { returns, clients } = useData()
  const buyers = new Map(clients.map((c) => [c.id, c]))
  const [q, search] = useState(''),
    [date, set] = useState('')
  const records = returns.filter(
    (r) =>
      (!date || r.date === date) &&
      matches(
        q,
        r.buyer.name,
        r.buyer.address,
        buyers.get(r.clientId)?.name ?? '',
        buyers.get(r.clientId)?.address ?? '',
        r.resolution ?? 'Возврат денег',
        r.number,
        r.reason,
        ...r.lines.map((l) => l.name),
      ),
  )
  return (
    <div className="stack">
      <div className="row wrap toolbar slimTools">
        <Search value={q} change={search} placeholder="Поиск" />
        <input
          className="auto"
          aria-label="Дата возврата"
          type="date"
          value={date}
          onChange={(e) => set(e.target.value)}
        />
        <a
          className="btn primary shortAction"
          aria-label="Новый возврат"
          title="Новый возврат"
          href="#/returns/new"
        >
          <Plus />
          <span>Новый возврат</span>
        </a>
      </div>
      <section className="panel stack">
        <div className="row spread">
          <h2>Акты · {records.length}</h2>
          <b>{money(sum(records.map((r) => r.total)))}</b>
        </div>
        <ReturnsList records={records} />
      </section>
    </div>
  )
}

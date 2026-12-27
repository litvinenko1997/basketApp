import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { matches } from '@/shared/lib/matches'
import { Search } from '@/shared/ui/Search'
import { ReturnsList } from '@/widgets/ReturnsList'
import { Plus } from 'lucide-react'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
export function Returns() {
  const { returns } = useData()
  const [q, search] = useState(''),
    [date, set] = useState('')
  const records = returns.filter(
    (r) =>
      (!date || r.date === date) &&
      matches(q, r.buyer.name, r.number, r.reason, ...r.lines.map((l) => l.name)),
  )
  return (
    <div className="stack">
      <div className="row wrap toolbar">
        <Search value={q} change={search} placeholder="Клиент, товар, причина" />
        <input
          className="auto"
          aria-label="Дата возврата"
          type="date"
          value={date}
          onChange={(e) => set(e.target.value)}
        />
        <a className="btn primary" href="#/returns/new">
          <Plus />
          Новый возврат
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

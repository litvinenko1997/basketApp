import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { matches } from '@/shared/lib/matches'
import { Search } from '@/shared/ui/Search'
import { ReturnsList } from '@/widgets/ReturnsList'
import { Plus } from 'lucide-react'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { makePeriod } from '@/shared/lib/makePeriod'
import { within } from '@/shared/lib/within'
import { PeriodPicker } from '@/shared/ui/PeriodPicker'
import { clientTitle } from '@/entities/clients/clientTitle'
export function Returns() {
  const { returns, clients, today } = useData()
  const buyers = new Map(clients.map((c) => [c.id, c]))
  const [q, search] = useState(''),
    [p, set] = useState(makePeriod('Всё время', today)),
    [id, choose] = useState(''),
    [type, kind] = useState('')
  const records = returns.filter(
    (r) =>
      within(r.date, p.mode === 'Период' ? p : makePeriod(p.mode, today)) &&
      (!id || r.clientId === id) &&
      (!type || (r.resolution ?? 'Возврат денег') === type) &&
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
    <div className="stack returnsPage">
      <div className="row wrap toolbar slimTools">
        <Search value={q} change={search} placeholder="Поиск" />
        <select
          className="auto"
          aria-label="Клиент возврата"
          value={id}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Все клиенты</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {clientTitle(c)}
            </option>
          ))}
        </select>
        <select
          className="auto"
          aria-label="Тип возврата"
          value={type}
          onChange={(e) => kind(e.target.value)}
        >
          <option value="">Все решения</option>
          {['Обмен', 'Скидка', 'Возврат денег'].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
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
      <PeriodPicker all value={p} change={set} />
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

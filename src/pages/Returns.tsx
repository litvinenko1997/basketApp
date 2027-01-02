import { PendingReturns } from '@/features/returns/PendingReturns'
import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { matches } from '@/shared/lib/matches'
import { makePeriod } from '@/shared/lib/makePeriod'
import { within } from '@/shared/lib/within'
import { clientTitle } from '@/entities/clients/clientTitle'
import { ReturnsToolbar } from '@/features/returns/ReturnsToolbar'
import { ReturnsHistoryPanel } from '@/features/returns/ReturnsHistoryPanel'
export function Returns() {
  const { returns, clients, orders, today } = useData()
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
      <PendingReturns />
      <ReturnsToolbar
        query={q}
        onQueryChange={search}
        resolution={type}
        onResolutionChange={kind}
        period={p}
        today={today}
        onPeriodChange={set}
        addLabel="Новый возврат"
        addHref="#/returns/new"
        clientFilter={{
          value: id,
          onChange: choose,
          options: clients.map((client) => ({ id: client.id, label: clientTitle(client) })),
        }}
      />
      <ReturnsHistoryPanel records={records} clients={clients} orders={orders} />
    </div>
  )
}

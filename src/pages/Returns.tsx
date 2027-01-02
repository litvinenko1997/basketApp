import { useEntryState } from '@/shared/lib/useEntryState'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/shared/db/db'
import { RemoveButton } from '@/features/removal/RemoveButton'
import { PendingReturns } from '@/features/returns/PendingReturns'
import { useData } from '@/shared/db/useData'
import { matches } from '@/shared/lib/matches'
import { makePeriod } from '@/shared/lib/makePeriod'
import { moscowDay } from '@/shared/lib/moscowDay'
import { within } from '@/shared/lib/within'
import { clientTitle } from '@/entities/clients/clientTitle'
import { ReturnsToolbar } from '@/features/returns/ReturnsToolbar'
import { ReturnsHistoryPanel } from '@/features/returns/ReturnsHistoryPanel'
export function Returns() {
  const { returns, clients, orders, today } = useData()
  const hidden = useLiveQuery(() => db.orders.filter((o) => !!o.invoiceDeleted).toArray(), []) ?? []
  const buyers = new Map(clients.map((c) => [c.id, c]))
  const [q, search] = useEntryState('returns.q', ''),
    [p, set] = useEntryState('returns.p', makePeriod('Всё время', today)),
    [id, choose] = useEntryState('returns.id', ''),
    [type, kind] = useEntryState('returns.type', '')
  const range = p.mode === 'Период' ? p : makePeriod(p.mode, today)
  const sources = new Map(orders.map((o) => [o.id, o]))
  const records = returns.filter(
    (r) =>
      within(r.date, range) &&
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
        r.comment,
        sources.get(r.orderId ?? '')?.number ?? '',
        sources.get(r.settlementOrderId ?? '')?.number ?? '',
        ...r.lines.map((l) => sources.get(l.sourceId ?? '')?.number ?? ''),
        r.reason,
        ...r.lines.map((l) => l.name),
      ),
  )
  return (
    <div className="stack returnsPage">
      <PendingReturns
        include={(r) => {
          const source = sources.get(r.orderId),
            client = buyers.get(r.clientId)
          return (
            within(moscowDay(r.createdAt), range) &&
            (!id || r.clientId === id) &&
            (!type || r.resolution === type) &&
            matches(
              q,
              client?.name ?? '',
              client?.address ?? '',
              r.reason,
              r.comment,
              r.resolution,
              source?.number ?? '',
              sources.get(r.linkedOrderId ?? '')?.number ?? '',
              ...r.items.map(
                (item) => source?.lines.find((l) => l.productId === item.productId)?.name ?? '',
              ),
            )
          )
        }}
      />
      {!!hidden.length && (
        <details className="panel stack">
          <summary>Ранее скрытые накладные · {hidden.length}</summary>
          <p>
            Эти документы исключены из расчётов. Можно удалить их вместе с оплатами и возвратами после
            проверки.
          </p>
          {hidden.map((o) => (
            <div key={o.id} className="row spread">
              <span>
                {o.buyer.name} · № {o.number}
              </span>
              <RemoveButton kind="order" id={o.id} />
            </div>
          ))}
        </details>
      )}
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

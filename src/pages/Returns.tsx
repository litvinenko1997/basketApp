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
import { clientTitle } from '@/entities/clients/clientTitle'
import { useClientReturnRequests } from '@/features/clients/useClientReturnRequests'
import { Tag } from '@/shared/ui/Tag'
import { shortDate } from '@/shared/lib/shortDate'
import { LineList } from '@/entities/orders/LineList'
export function Returns() {
  const { returns, clients, orders, products, today } = useData()
  const buyers = new Map(clients.map((c) => [c.id, c]))
  const [q, search] = useState(''),
    [p, set] = useState(makePeriod('Всё время', today)),
    [id, choose] = useState(''),
    [type, kind] = useState('')
  const { requests: clientRequests, error: clientRequestsError } = useClientReturnRequests()
  const pendingClientRequests = clientRequests.filter(
    (request) => !returns.some((record) => record.id === request.id),
  )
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
      {clientRequestsError && (
        <p className="notice" role="alert">
          Не удалось обновить заявки клиентов: {clientRequestsError}
        </p>
      )}
      {!!pendingClientRequests.length && (
        <section className="panel stack">
          <h2>Заявки клиентов на возврат · {pendingClientRequests.length}</h2>
          {pendingClientRequests.map((request) => {
            const buyer = buyers.get(request.clientId)
            const order = orders.find((item) => item.id === request.orderId)
            const lines =
              order?.lines.flatMap((line) => {
                const item = request.items.find((entry) => entry.productId === line.productId)
                return item
                  ? [
                      {
                        ...line,
                        qty: item.qty,
                        lineTotal: (line.lineTotal * item.qty) / line.qty,
                      },
                    ]
                  : []
              }) ?? []
            return (
              <article className="panel stack" key={request.id}>
                <div className="row spread wrap">
                  <b>{buyer ? clientTitle(buyer) : request.clientId}</b>
                  <Tag value="Ожидает подтверждения" />
                </div>
                <small>
                  Накладная {order?.number ?? request.orderId} ·{' '}
                  {shortDate(request.createdAt.slice(0, 10))}
                </small>
                <div className="row wrap">
                  <Tag value={request.resolution} />
                  <Tag value={request.reason} />
                </div>
                {request.comment && <p>{request.comment}</p>}
                {lines.length ? (
                  <LineList lines={lines} products={products} editable={false} />
                ) : (
                  <p className="notice">Позиции заявки не найдены в исходной накладной.</p>
                )}
                <a
                  className="btn primary"
                  href={`#/returns/new/${request.orderId}?clientReturn=${encodeURIComponent(request.id)}`}
                >
                  Проверить и оформить возврат
                </a>
              </article>
            )
          })}
        </section>
      )}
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
        <select
          className="auto returnsPeriodFilter"
          aria-label="Период возвратов"
          value={p.mode}
          onChange={(e) => set(makePeriod(e.target.value, today))}
        >
          {['Всё время', 'Сегодня', '7 дней', '30 дней', 'Месяц', 'Период'].map((mode) => (
            <option key={mode}>{mode}</option>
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
      {p.mode === 'Период' && (
        <div className="row returnsDateRange">
          <label>
            С
            <input
              type="date"
              aria-label="С"
              value={p.from}
              max={p.to}
              onChange={(e) =>
                e.target.value &&
                set({
                  ...p,
                  from: e.target.value,
                  to: e.target.value > p.to ? e.target.value : p.to,
                })
              }
            />
          </label>
          <label>
            По
            <input
              type="date"
              aria-label="По"
              value={p.to}
              min={p.from}
              onChange={(e) =>
                e.target.value &&
                set({
                  ...p,
                  to: e.target.value,
                  from: e.target.value < p.from ? e.target.value : p.from,
                })
              }
            />
          </label>
        </div>
      )}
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

import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { matches } from '@/shared/lib/matches'
import { XCircle } from 'lucide-react'
import { makePeriod } from '@/shared/lib/makePeriod'
import { within } from '@/shared/lib/within'
import { clientTitle } from '@/entities/clients/clientTitle'
import { useClientReturnRequests } from '@/features/clients/useClientReturnRequests'
import { Tag } from '@/shared/ui/Tag'
import { shortDate } from '@/shared/lib/shortDate'
import { LineList } from '@/entities/orders/LineList'
import { CLIENT_RETURN_REJECTION_REASONS } from '@/types/ClientReturnRequest'
import { rejectClientReturn } from '@/features/clients/rejectClientReturn'
import { notify } from '@/shared/lib/notify'
import { ReturnsToolbar } from '@/features/returns/ReturnsToolbar'
import { ReturnsHistoryPanel } from '@/features/returns/ReturnsHistoryPanel'
export function Returns() {
  const { returns, clients, orders, products, today } = useData()
  const buyers = new Map(clients.map((c) => [c.id, c]))
  const [q, search] = useState(''),
    [p, set] = useState(makePeriod('Всё время', today)),
    [id, choose] = useState(''),
    [type, kind] = useState(''),
    [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({})
  const { requests: clientRequests, error: clientRequestsError } = useClientReturnRequests()
  const pendingClientRequests = clientRequests.filter(
    (request) =>
      request.status === 'pending' &&
      (!request.linkedOrderId ||
        orders.some(
          (order) =>
            order.id === request.linkedOrderId &&
            order.status !== 'Черновик' &&
            order.status !== 'Отменён',
        )) &&
      !returns.some((record) => record.id === request.id),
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
                  <Tag value="Ожидает" />
                </div>
                <small>
                  Накладная {order?.number ?? request.orderId} ·{' '}
                  {shortDate(request.createdAt.slice(0, 10))}
                  {request.linkedOrderId &&
                    ` · привязана к заявке ${orders.find((item) => item.id === request.linkedOrderId)?.number ?? ''}`}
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
                <div className="row wrap">
                  <a
                    className="btn primary"
                    href={`#/returns/new/${request.orderId}?clientReturn=${encodeURIComponent(request.id)}`}
                  >
                    Проверить и оформить возврат
                  </a>
                  <select
                    aria-label="Причина отказа"
                    value={rejectionReasons[request.id] ?? ''}
                    onChange={(event) =>
                      setRejectionReasons((current) => ({
                        ...current,
                        [request.id]: event.target.value,
                      }))
                    }
                  >
                    <option value="">Выберите причину отказа</option>
                    {CLIENT_RETURN_REJECTION_REASONS.map((reason) => (
                      <option key={reason} value={reason}>
                        {reason}
                      </option>
                    ))}
                  </select>
                  <button
                    className="btn danger"
                    type="button"
                    disabled={!rejectionReasons[request.id]}
                    onClick={() => {
                      const reason = rejectionReasons[request.id]
                      if (!reason) return
                      void rejectClientReturn(request.id, reason)
                        .then(() => {
                          window.dispatchEvent(new Event('basket:returns'))
                          notify('Заявка на возврат отклонена')
                        })
                        .catch((error: unknown) =>
                          notify(
                            error instanceof Error ? error.message : 'Не удалось отклонить заявку',
                            true,
                          ),
                        )
                    }}
                  >
                    <XCircle />
                    Отказать
                  </button>
                </div>
              </article>
            )
          })}
        </section>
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

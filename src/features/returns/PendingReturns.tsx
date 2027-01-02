import type { ClientReturnRequest } from '@/types/ClientReturnRequest'
import { useData } from '@/shared/db/useData'
import { useContext } from 'react'
import { ReturnInboxContext } from '@/features/clients/ReturnInboxContext'
import { ReturnRequestRow } from './ReturnRequestRow'
import { ReturnDecision } from './ReturnDecision'

export function PendingReturns({
  clientId,
  include,
}: {
  clientId?: string
  include?: (request: ClientReturnRequest) => boolean
}) {
  const { orders, clients, returns } = useData()
  const { requests, error } = useContext(ReturnInboxContext)
  const pending = requests.filter(
    (r) =>
      r.status === 'pending' &&
      (!include || include(r)) &&
      (!clientId || r.clientId === clientId) &&
      !returns.some((record) => record.id === r.id),
  )
  if (!pending.length && !error) return null
  return (
    <section className={clientId ? 'wide pendingReminder' : 'panel stack'}>
      {error && (
        <p className="notice" role="alert">
          Не удалось проверить возвраты клиентов. {error}
        </p>
      )}
      {!!pending.length && (
        <>
          <h2 role={clientId ? 'status' : undefined}>
            {clientId ? 'У клиента есть необработанные возвраты' : 'Заявки клиентов на возврат'} ·{' '}
            {pending.length}
          </h2>
          <div className="slimReturns">
            {pending.map((request) => {
              const order = orders.find(
                (o) => o.id === request.orderId && o.clientId === request.clientId,
              )
              const buyer = clients.find((c) => c.id === request.clientId) ?? order?.buyer
              const linked = orders.find((o) => o.id === request.linkedOrderId)
              return (
                <ReturnRequestRow
                  key={request.id}
                  request={request}
                  order={order}
                  buyer={buyer ?? { name: request.clientId, address: '' }}
                >
                  {request.linkedOrderId && (
                    <small>
                      Связана с заявкой {linked ? '№ ' + linked.number : 'клиента'}
                      {!linked || linked.status === 'Отменён'
                        ? ' · требуется отдельное согласование'
                        : request.resolution === 'Скидка'
                          ? ' · укажите скидку после подтверждения заказа'
                          : linked.status === 'Черновик'
                            ? ' · возврат будет принят при подтверждении заявки'
                            : ''}
                    </small>
                  )}
                  <ReturnDecision
                    request={request}
                    canReview={!!order && linked?.status !== 'Черновик'}
                  />
                </ReturnRequestRow>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}

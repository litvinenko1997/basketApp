import { useData } from '@/shared/db/useData'
import { useClientReturnRequests } from '@/features/clients/useClientReturnRequests'
import { ReturnRequestRow } from './ReturnRequestRow'
import { ReturnDecision } from './ReturnDecision'

export function PendingReturns({ clientId }: { clientId?: string }) {
  const { orders, clients, returns } = useData()
  const { requests, error } = useClientReturnRequests()
  const pending = requests.filter(
    (r) =>
      r.status === 'pending' &&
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
                      {linked?.status === 'Черновик'
                        ? ' · возврат будет принят при подтверждении заявки'
                        : ''}
                    </small>
                  )}
                  <ReturnDecision
                    request={request}
                    canReview={
                      !!order &&
                      (!request.linkedOrderId ||
                        (!!linked && linked.status !== 'Черновик' && linked.status !== 'Отменён'))
                    }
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

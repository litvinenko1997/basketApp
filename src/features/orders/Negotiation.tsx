import type { Order } from '@/types/Order'
import type { Discussion } from '@/types/Discussion'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/shared/db/db'
import { task } from '@/shared/lib/task'
import { sendDiscussion } from './sendDiscussion'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export function Negotiation({
  order,
  sessionId,
  messages,
}: {
  order: Order
  sessionId?: string
  messages?: Discussion[]
}) {
  const admin = !sessionId
  const local = useLiveQuery(
    async () => (admin ? db.discussions.where('orderId').equals(order.id).toArray() : []),
    [order.id, admin],
  )
  const records =
    (admin ? local : messages)?.filter((m) => m.orderId === order.id && m.clientId === order.clientId) ??
    []
  const active = order.status !== 'Отменён' && !shipmentDay(order)
  if (!records.length && (!active || (!admin && order.status === 'Черновик'))) return null
  const kind = admin ? 'replace' : 'change'
  return (
    <details
      className="panel"
      open={records.some(
        (r) => !r.answer && r.kind !== kind && (r.kind !== 'near' || (!admin && active)),
      )}
    >
      <summary>
        {admin ? 'Согласование с клиентом' : 'Изменения и доставка'} · {records.length}
      </summary>
      {records.map((m) => (
        <div key={m.id} className="stack">
          <b>
            {m.kind === 'change'
              ? 'Запрос клиента'
              : m.kind === 'near'
                ? 'Доставка'
                : 'Предложена замена'}
          </b>
          <span>{m.text}</span>
          {m.kind !== 'near' &&
            (m.answer ? (
              <small>
                {m.answer === 'yes' ? 'Согласовано · проверьте итоговый состав заявки' : 'Отклонено'}
              </small>
            ) : active && m.kind !== kind ? (
              <div className="row wrap">
                {(['yes', 'no'] as const).map((answer) => (
                  <button
                    key={answer}
                    onClick={() => {
                      if (
                        confirm(
                          answer === 'yes'
                            ? 'Согласовать? Состав заявки администратор меняет отдельно.'
                            : 'Отклонить предложение?',
                        )
                      )
                        void task(
                          () => sendDiscussion(order, m.kind, m.text, sessionId, { id: m.id, answer }),
                          'Ответ отправлен',
                        )
                    }}
                  >
                    {answer === 'yes' ? 'Согласовать' : 'Отклонить'}
                  </button>
                ))}
              </div>
            ) : (
              <small>{active ? 'Ожидает ответа' : 'Заявка закрыта'}</small>
            ))}
        </div>
      ))}
      {active &&
        (admin || order.status !== 'Черновик') &&
        !records.some((r) => !r.answer && r.kind === kind) && (
          <button
            onClick={() => {
              const text = prompt(
                admin
                  ? 'Что предлагаем заменить и на какой товар, по какой цене?'
                  : 'Что нужно изменить в заявке?',
              )?.trim()
              if (text)
                void task(
                  () => sendDiscussion(order, kind, text, sessionId),
                  'Отправлено на согласование',
                )
            }}
          >
            {admin ? 'Предложить замену' : 'Запросить изменение'}
          </button>
        )}
      {admin && active && (
        <small>Согласование не меняет цены и состав автоматически. После ответа проверьте заявку.</small>
      )}
    </details>
  )
}

import type { ReturnRecord } from '@/types/ReturnRecord'
import { useData } from '@/shared/db/useData'
import { clientTitle } from '@/entities/clients/clientTitle'
import { shortDate } from '@/shared/lib/shortDate'
import { money } from '@/shared/lib/money'
import { task } from '@/shared/lib/task'
import { markReturnDelivered } from '@/features/returns/markReturnDelivered'
import { ArrowLeftRight, DollarSign, Check, Percent } from 'lucide-react'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'
export function ReturnDeliveryTasks({ records }: { records: ReturnRecord[] }) {
  const { clients: clientRows, orders } = useData()
  const clients = new Map(clientRows.map((client) => [client.id, client]))
  if (!records.length) return null
  return (
    <section className="panel stack">
      <h2>Возвраты без товарного заказа · {records.length}</h2>
      {records.map((record) => {
        const client = clients.get(record.clientId),
          resolution = record.resolution ?? 'Возврат денег',
          settlementOrder = orders.find((order) => order.id === record.settlementOrderId)
        return (
          <div className="item" key={record.id}>
            <a className="grow" href={'#/returns/' + record.id}>
              <b>{client ? clientTitle(client) : record.buyer.name}</b>
              <small>
                Акт № {record.number} · доставить{' '}
                {record.deliveryDate ? shortDate(record.deliveryDate) : 'без даты'}
              </small>
              <small>
                {resolution} · {record.lines.map((line) => line.name + ' × ' + line.qty).join(', ')}
              </small>
            </a>
            <span className="tag">
              {resolution === 'Обмен' ? (
                <ArrowLeftRight />
              ) : resolution === 'Скидка' ? (
                <Percent />
              ) : (
                <DollarSign />
              )}
              {resolution === 'Обмен'
                ? 'Без доплаты'
                : resolution === 'Скидка' && record.discountRate !== undefined
                  ? record.discountRate + '%'
                  : money(
                      settlementOrder
                        ? returnSettlementAmount(record, settlementOrder)
                        : record.resolution === 'Скидка'
                          ? (record.credit ?? 0)
                          : record.total,
                    )}
            </span>
            <button
              type="button"
              className="icon"
              aria-label="Отметить возврат доставленным"
              title="Отметить доставленным"
              onClick={() =>
                void task(
                  () => markReturnDelivered(record.id),
                  'Возврат отмечен доставленным',
                )
              }
            >
              <Check />
            </button>
          </div>
        )
      })}
    </section>
  )
}

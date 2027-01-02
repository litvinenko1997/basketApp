import { orderAmount } from '@/entities/orders/orderAmount'
import { deliveryDestination } from './deliveryDestination'
import type { Order } from '@/types/Order'
import type { Client } from '@/types/Client'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { Tag } from '@/shared/ui/Tag'
import { balance } from '@/entities/orders/balance'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { posted } from '@/entities/orders/posted'
import { priorClientDebt } from '@/entities/orders/priorClientDebt'
import { ClientActions } from '@/entities/clients/ClientActions'
import { SettlementAction } from '@/features/orders/SettlementAction'
import { InvoiceMessage } from '@/features/orders/InvoiceMessage'
import { useData } from '@/shared/db/useData'
import { ReturnMarker } from '@/entities/returns/ReturnMarker'
import { Check, Repeat } from 'lucide-react'
import { saveOrder } from '@/features/orders/saveOrder'
import { approveLinkedClientReturns } from '@/features/returns/approveLinkedClientReturns'
import { task } from '@/shared/lib/task'
import { notify } from '@/shared/lib/notify'
export function OrderRow({
  order: o,
  client,
  visit,
}: {
  order: Order
  client?: Client
  visit?: string
}) {
  const { orders, returns } = useData()
  const { address, gps } = deliveryDestination(o, client)
  const date = shipmentDay(o),
    due = balance(o),
    previousDebt = date || o.status === 'Отменён' ? 0 : priorClientDebt(o, orders, returns),
    attached = returns.filter((r) => r.settlementOrderId === o.id || o.includedReturnIds?.includes(r.id))
  return (
    <article className="salesRow">
      <a href={'#/orders/' + o.id} className="orderRow">
        <div className="rowTitle">
          <b>
            {client?.name ?? o.buyer.name}{' '}
            {visit && (
              <span className={visit.startsWith('Визит') ? 'visitBadge' : 'visitBadge missing'}>
                {visit}
              </span>
            )}
          </b>
          <small>{address}</small>
          {o.note && <small>Клиент · {o.note}</small>}
          <small>
            № {o.number} · {date ? 'Отгрузка' : 'План'} {shortDate(date ?? o.date)} · {o.lines.length}{' '}
            поз.
          </small>
        </div>
        <div className="salesAmount">
          <strong>{money(orderAmount(o))}</strong>
          {!!o.returnCredit && <small>Зачёт −{money(o.returnCredit)}</small>}
          {previousDebt > 0 && <small className="warning">Долг · {money(previousDebt)}</small>}
          {posted(o) && (due !== o.total || date) && due !== 0 && (
            <small>
              {due < 0 ? 'Зачёт ' : date ? 'Долг ' : 'Осталось '}
              {money(Math.abs(due))}
            </small>
          )}
          <Tag value={o.status} />
          {o.repeat && (
            <span
              className="tag blue"
              title={`Повтор: каждые ${o.repeat.step} дн. до ${shortDate(o.repeat.until)}`}
              aria-label="Повторяющаяся заявка"
            >
              <Repeat size={14} />
              Повтор
            </span>
          )}
          {!!attached.length && (
            <div className="orderReturnMarker" aria-label="К заявке прикреплён возврат">
              {attached.map((record) => {
                return <ReturnMarker key={record.id} order={o} record={record} />
              })}
            </div>
          )}
        </div>
      </a>
      <div className="row smallGap saleActions">
        {client && <ClientActions client={{ ...client, address, gps }} order={false} />}
        {o.status === 'Черновик' && o.comment === 'Заявка отправлена клиентом через личный кабинет' && (
          <button
            type="button"
            className="icon primary"
            title="Принять заявку"
            aria-label="Принять заявку"
            onClick={() =>
              void task(async () => {
                await saveOrder({ ...o, status: 'Подтверждён' }, o, 'confirm')
                try {
                  await approveLinkedClientReturns(o.id)
                  notify('Заявка принята')
                } catch (error) {
                  notify(
                    'Заявка подтверждена, но связанный возврат не обработан: ' +
                      (error instanceof Error ? error.message : 'неизвестная ошибка'),
                    true,
                  )
                }
              })
            }
          >
            <Check />
          </button>
        )}
        {visit === 'Без GPS' && client && (
          <a className="link" href={'#/clients/edit/' + client.id}>
            GPS
          </a>
        )}
        <InvoiceMessage client={client} order={o} />
        {posted(o) && <SettlementAction order={o} compact />}
      </div>
    </article>
  )
}

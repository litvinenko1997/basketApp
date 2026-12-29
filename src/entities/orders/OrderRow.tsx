import type { Order } from '@/types/Order'
import type { Client } from '@/types/Client'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { Tag } from '@/shared/ui/Tag'
import { balance } from '@/entities/orders/balance'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { posted } from '@/entities/orders/posted'
import { ClientActions } from '@/entities/clients/ClientActions'
import { SettlementAction } from '@/features/orders/SettlementAction'
import { InvoiceMessage } from '@/features/orders/InvoiceMessage'
import { useData } from '@/shared/db/useData'
import { ArrowLeftRight, DollarSign, Percent } from 'lucide-react'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'
import { returnQuantitySummary } from '@/entities/returns/returnQuantitySummary'
export function OrderRow({ order: o, client }: { order: Order; client?: Client }) {
  const { returns } = useData()
  const date = shipmentDay(o),
    due = balance(o),
    attached = returns.filter((r) => r.settlementOrderId === o.id || o.includedReturnIds?.includes(r.id))
  return (
    <article className="salesRow">
      <a href={'#/orders/' + o.id} className="orderRow">
        <div className="rowTitle">
          <b>{client?.name ?? o.buyer.name}</b>
          <small>{client?.address ?? o.buyer.address}</small>
          <small>
            № {o.number} · {date ? 'Отгрузка' : 'План'} {shortDate(date ?? o.date)} · {o.lines.length}{' '}
            поз.
          </small>
        </div>
        <div className="salesAmount">
          <strong>{money(Math.max(0, o.total - (o.returnCredit ?? 0)))}</strong>
          {posted(o) && (due !== o.total || date) && due !== 0 && (
            <small>
              {due < 0 ? 'Зачёт ' : date ? 'Долг ' : 'Осталось '}
              {money(Math.abs(due))}
            </small>
          )}
          <Tag value={o.status} />
          {!!attached.length && (
            <div className="orderReturnMarker" aria-label="К заявке прикреплён возврат">
              {attached.map((record) => {
                const resolution = record.resolution ?? 'Возврат денег'
                const quantity = returnQuantitySummary(record.lines)
                const amount = returnSettlementAmount(record, o)
                const label =
                  resolution === 'Возврат денег'
                    ? 'Возврат'
                    : resolution === 'Обмен'
                      ? 'Обмен'
                      : 'Скидка'
                const accessibleLabel =
                  resolution === 'Возврат денег'
                    ? 'Возврат $'
                    : resolution === 'Скидка'
                      ? 'Скидка %'
                      : 'Обмен'
                return (
                  <span
                    className="orderReturnIcon"
                    key={record.id}
                    title={label + ' · ' + quantity + ' · ' + money(amount)}
                    aria-label={accessibleLabel + ' · ' + quantity}
                  >
                    {resolution === 'Обмен' ? (
                      <ArrowLeftRight />
                    ) : resolution === 'Скидка' ? (
                      <Percent />
                    ) : (
                      <DollarSign />
                    )}
                    <span>{label}</span>
                    <span>{quantity}</span>
                  </span>
                )
              })}
            </div>
          )}
        </div>
      </a>
      <div className="row smallGap saleActions">
        {client && <ClientActions client={client} order={false} />}
        <InvoiceMessage client={client} order={o} />
        {posted(o) && <SettlementAction order={o} compact />}
      </div>
    </article>
  )
}

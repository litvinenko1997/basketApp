import { orderAmount } from '@/entities/orders/orderAmount'
import type { Client } from '@/types/Client'
import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { dueDate } from '@/entities/orders/dueDate'
import { outstanding } from '@/entities/orders/outstanding'
import { Phone, ChevronRight } from 'lucide-react'
export function ControlList({
  tab,
  clients,
  orders,
  returns,
  absence,
  today,
}: {
  tab: number
  clients: Client[]
  orders: Order[]
  returns: ReturnRecord[]
  absence: Map<string, string>
  today: string
}) {
  const rows =
    tab === 2
      ? clients.map((c) => ({
          id: c.id,
          path: '#/clients/' + c.id,
          client: c,
          title: c.name,
          date: absence.get(c.id)!,
          note: 'Последняя отгрузка',
          amount: '',
        }))
      : orders.map((o) => ({
          id: o.id,
          path: '#/orders/' + o.id,
          client: clients.find((c) => c.id === o.clientId),
          title: o.buyer.name,
          date: tab === 0 ? o.date : dueDate(o),
          note: (tab === 0 ? 'План' : 'Срок оплаты') + ' · № ' + o.number,
          amount: money(tab === 0 ? orderAmount(o) : outstanding(o, returns)),
        }))
  return (
    <div className="controlList wide">
      {rows
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((row) => (
          <div className="item" key={row.id}>
            <a href={row.path} className="row grow">
              <div className="grow">
                <b>{row.title}</b>
                <small>
                  {row.note} · {shortDate(row.date)} ·{' '}
                  {Math.round((Date.parse(today) - Date.parse(row.date)) / 86400000)} дн.
                </small>
              </div>
              {row.amount && <b>{row.amount}</b>}
              <ChevronRight size={14} />
            </a>
            {row.client?.phone && (
              <a
                href={'tel:' + row.client.phone.replace(/[^\d+]/g, '')}
                className="icon"
                title="Позвонить"
                aria-label={'Позвонить · ' + row.title}
              >
                <Phone />
              </a>
            )}
          </div>
        ))}
    </div>
  )
}

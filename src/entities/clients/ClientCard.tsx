import { shipmentDay } from '@/entities/orders/shipmentDay'
import { shortDate } from '@/shared/lib/shortDate'
import { paymentLabel } from '@/entities/orders/paymentLabel'
import type { Client } from '@/types/Client'
import type { Order } from '@/types/Order'
import { Avatar } from '@/shared/ui/Avatar'
import { ClientActions } from '@/entities/clients/ClientActions'
import { CircleCheck, Clock3, MapPin } from 'lucide-react'
import { money } from '@/shared/lib/money'
import { outstanding } from '@/entities/orders/outstanding'
import { useData } from '@/shared/db/useData'
export function ClientCard({
  client: c,
  orders,
  debt,
  index,
}: {
  client: Client
  orders: Order[]
  debt: number
  index: number
}) {
  const { returns } = useData()
  return (
    <article className="panel stack clientCard">
      <a className="stack" href={'#/clients/' + c.id}>
        <div className="row">
          <Avatar name={c.name} index={index} />
          <div className="grow">
            <h3>{c.name}</h3>
            <small>
              {c.kind} · {c.outlet}
            </small>
          </div>
          {orders[0] &&
            (outstanding(orders[0], returns) <= 0 ? (
              <CircleCheck aria-label="Последняя заявка оплачена" className="success" />
            ) : (
              <Clock3 aria-label="Последняя заявка не оплачена" className="warning" />
            ))}
        </div>
        {orders[0] && (
          <small>
            Покупка {shortDate(shipmentDay(orders[0])!)} · {money(orders[0].total)}
          </small>
        )}
        {c.nextDate && (
          <small>
            {c.stage} · {c.nextDate.split('-').reverse().join('.')} {c.nextTime}
          </small>
        )}
        <div className="row muted">
          <MapPin size={17} />
          {c.address}
        </div>
        <div className="row spread">
          <span className="tag">{paymentLabel(c)}</span>
          {debt > 0 && <b className="danger">Долг {money(debt)}</b>}
        </div>
      </a>
      <ClientActions client={c} />
    </article>
  )
}

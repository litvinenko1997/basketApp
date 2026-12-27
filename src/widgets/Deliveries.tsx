import type { Order } from '@/types/Order'
import { useData } from '@/shared/db/useData'
import { ClientActions } from '@/entities/clients/ClientActions'
import { MapPin } from 'lucide-react'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
export function Deliveries({ orders }: { orders: Order[] }) {
  const { clients } = useData()
  if (!orders.length) return null
  const stops = clients
    .filter((c) => orders.some((o) => o.clientId === c.id))
    .sort((a, b) => a.address.localeCompare(b.address, 'ru', { numeric: true }))
  return (
    <details className="panel stops">
      <summary>
        <MapPin size={16} /> Доставки по адресам · {stops.length}
      </summary>
      {stops.map((c) => {
        const group = orders.filter((o) => o.clientId === c.id)
        return (
          <div key={c.id} className="item">
            <div className="grow">
              <b>{c.name}</b>
              <small>{c.address}</small>
              <div className="row wrap">
                {group.map((o) => (
                  <a key={o.id} className="link" href={'#/orders/' + o.id}>
                    № {o.number}
                  </a>
                ))}
                <b>{money(sum(group.map((o) => o.total)))}</b>
              </div>
            </div>
            <ClientActions client={c} order={false} />
          </div>
        )
      })}
    </details>
  )
}

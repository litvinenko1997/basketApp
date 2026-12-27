import type { Client } from '@/types/Client'
import { Navigation, Phone, Plus } from 'lucide-react'
export function ClientActions({ client: c }: { client: Client }) {
  return (
    <div className="row quick">
      <a
        className="icon"
        aria-label="Маршрут"
        target="_blank"
        rel="noreferrer"
        href={'https://yandex.ru/maps/?rtext=~' + encodeURIComponent(c.gps || c.address) + '&rtt=auto'}
      >
        <Navigation />
      </a>
      <a className="icon" href={'tel:' + c.phone.replace(/[^\d+]/g, '')} aria-label="Позвонить">
        <Phone />
      </a>
      <a className="btn primary" href={'#/orders/new/' + c.id}>
        <Plus />
        Заказ
      </a>
    </div>
  )
}

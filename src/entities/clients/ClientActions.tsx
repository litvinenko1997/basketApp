import type { Client } from '@/types/Client'
import { Navigation, Phone, Plus } from 'lucide-react'
import { useData } from '@/shared/db/useData'
import { routeUrl } from '@/features/clients/routeUrl'
export function ClientActions({ client: c, order = true }: { client: Client; order?: boolean }) {
  const { settings } = useData()
  return (
    <div className="row quick">
      {(c.address || c.gps) && (
        <a
          className="icon"
          aria-label="Маршрут"
          title="Маршрут от меня"
          href={routeUrl(c, settings.mapProvider)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Navigation />
        </a>
      )}
      {c.phone && (
        <a
          className="icon"
          title="Позвонить"
          href={'tel:' + c.phone.replace(/[^\d+]/g, '')}
          aria-label="Позвонить"
        >
          <Phone />
        </a>
      )}
      {order && (
        <a
          className="icon primary"
          aria-label="Новый заказ"
          title="Новый заказ"
          href={'#/orders/new/' + c.id}
        >
          <Plus />
        </a>
      )}
    </div>
  )
}

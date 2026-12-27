import type { Client } from '@/types/Client'
import { Navigation, Phone, Plus } from 'lucide-react'
import { useData } from '@/shared/db/useData'
import { openRoute } from '@/features/clients/openRoute'
export function ClientActions({ client: c, order = true }: { client: Client; order?: boolean }) {
  const { settings } = useData()
  return (
    <div className="row quick">
      <button
        className="icon"
        type="button"
        aria-label="Маршрут"
        title="Маршрут от меня"
        onClick={() => openRoute(c, settings.mapProvider)}
      >
        <Navigation />
      </button>
      <a
        className="icon"
        title="Позвонить"
        href={'tel:' + c.phone.replace(/[^\d+]/g, '')}
        aria-label="Позвонить"
      >
        <Phone />
      </a>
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

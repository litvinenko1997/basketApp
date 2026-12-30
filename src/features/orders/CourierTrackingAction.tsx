import { useEffect, useState } from 'react'
import { Navigation, NavigationOff } from 'lucide-react'
import type { Order } from '@/types/Order'
import { db } from '@/shared/db/db'
import { notify } from '@/shared/lib/notify'

export function CourierTrackingAction({ order }: { order: Order }) {
  const [watching, setWatching] = useState(false)
  useEffect(() => {
    if (!watching) return
    if (!navigator.geolocation) {
      setWatching(false)
      notify('Браузер не поддерживает геолокацию', true)
      return
    }
    const id = navigator.geolocation.watchPosition(
      (position) => {
        const gps =
          position.coords.latitude.toFixed(6) + ', ' + position.coords.longitude.toFixed(6)
        void db.orders
          .update(order.id, { courier: { gps, updatedAt: new Date().toISOString() } })
          .catch(() => notify('Не удалось обновить местоположение курьера', true))
      },
      () => notify('Не удалось получить местоположение курьера', true),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [watching, order.id])
  return (
    <button
      type="button"
      className={'icon ' + (watching ? 'primary' : '')}
      aria-label={watching ? 'Остановить передачу местоположения курьера' : 'Передавать местоположение курьера'}
      title={watching ? 'Передача местоположения включена' : 'Передавать местоположение курьера'}
      onClick={() => setWatching((current) => !current)}
    >
      {watching ? <NavigationOff /> : <Navigation />}
    </button>
  )
}

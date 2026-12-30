import { useEffect, useRef, useState } from 'react'
import type { Map as LeafletMap } from 'leaflet'
import type { Order } from '@/types/Order'
import type { DeliveryAddress } from '@/types/DeliveryAddress'
import { shortDate } from '@/shared/lib/shortDate'
import { Navigation, X } from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import { deliveryDistanceKm } from '@/shared/lib/deliveryDistance'
import { deliveryGpsPoint } from '@/shared/lib/deliveryGpsPoint'

export function DeliveryTracker({
  order,
  client,
  onClose,
}: {
  order: Order
  client?: {
    gps?: string
    address?: string
    addresses?: DeliveryAddress[]
  }
  onClose: () => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const [error, setError] = useState('')
  const courier = deliveryGpsPoint(order.courier?.gps)
  const selectedAddress = client?.addresses?.find((address) => address.address === order.buyer.address)
  const destination =
    deliveryGpsPoint(selectedAddress?.gps) ??
    deliveryGpsPoint(client?.gps)
  const etaMinutes =
    courier && destination
      ? Math.max(7, Math.round((deliveryDistanceKm(courier, destination) / 25) * 60 * 1.25 + 10))
      : undefined
  useEffect(() => {
    let active = true
    let map: LeafletMap | undefined
    const element = container.current
    if (!element) return
    void import('leaflet')
      .then((L) => {
        if (!active) return
        map = L.map(element, { scrollWheelZoom: true })
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(map)
        const bounds: [number, number][] = []
        if (courier) {
          L.marker(courier).bindPopup('Курьер сейчас здесь').addTo(map)
          bounds.push(courier)
        }
        if (destination) {
          L.circleMarker(destination, {
            radius: 8,
            color: '#ffffff',
            weight: 2,
            fillColor: '#2563eb',
            fillOpacity: 1,
          })
            .bindPopup('Адрес доставки')
            .addTo(map)
          bounds.push(destination)
        }
        if (bounds.length === 1) map.setView(bounds[0], 14)
        else if (bounds.length > 1) map.fitBounds(bounds, { padding: [28, 28], maxZoom: 15 })
        else map.setView([55.751244, 37.618423], 4)
        requestAnimationFrame(() => {
          if (active) map?.invalidateSize()
        })
      })
      .catch((cause: unknown) => {
        if (active)
          setError(cause instanceof Error ? cause.message : 'Не удалось открыть карту')
      })
    return () => {
      active = false
      map?.remove()
    }
  }, [courier?.[0], courier?.[1], destination?.[0], destination?.[1]])
  return (
    <section className="clientMap">
      <div className="clientMapHeader">
        <button className="icon" aria-label="Закрыть отслеживание" title="Закрыть" onClick={onClose}>
          <X />
        </button>
        <div className="clientMapTitle">
          <strong><Navigation /> Доставка заявки № {order.number}</strong>
          <small>Дата · {shortDate(order.date)}</small>
        </div>
      </div>
      {error && <small className="clientMapError">{error}</small>}
      <div ref={container} className="clientMapCanvas" aria-label="Карта доставки" />
      <div className="panel stack">
        <b>{etaMinutes ? `Ориентировочно через ${etaMinutes} мин.` : 'Местоположение курьера не обновлено'}</b>
        {courier && (
          <small>
            Обновлено {order.courier?.updatedAt ? new Date(order.courier.updatedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : ''}
          </small>
        )}
        <small>Адрес · {order.buyer.address}</small>
        <small>Расчёт включает дорожную нагрузку и приблизительно 10 минут отгрузки.</small>
      </div>
    </section>
  )
}

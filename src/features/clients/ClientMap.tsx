import { useEffect, useMemo, useRef, useState } from 'react'
import type { Map as LeafletMap } from 'leaflet'
import type { Stop } from '@/features/orders/planVisits'
import { shortDate } from '@/shared/lib/shortDate'
import type { Client } from '@/types/Client'
import { clientMapPoint } from './clientMapPoint'
import { requestUserLocation } from './requestUserLocation'
import { LocateFixed, X } from 'lucide-react'
import { notify } from '@/shared/lib/notify'
import 'leaflet/dist/leaflet.css'

const legend = [
  { label: 'Работаем', color: '#16a34a' },
  { label: 'Знакомство', color: '#7c3aed' },
  { label: 'Образец / переговоры', color: '#eab308' },
  { label: 'Пауза', color: '#eab308' },
  { label: 'Отказ', color: '#dc2626' },
  { label: 'Моя локация', color: '#2563eb' },
]

export function ClientMap({
  clients,
  onClose,
  delivery,
}: {
  clients: Client[]
  onClose: () => void
  delivery?: { stops: Stop[]; positions: Map<string, number>; date: string; total: number }
}) {
  const container = useRef<HTMLDivElement>(null)
  const [location, setLocation] = useState<{
      latitude: number
      longitude: number
      accuracy: number
    }>(),
    [locationError, setLocationError] = useState(''),
    [locating, setLocating] = useState(false),
    [mapError, setMapError] = useState('')
  const pointKey = JSON.stringify(
    clients.map((client) => [client.id, client.name, client.address, client.gps, client.stage]),
  )
  const deliveryKey = JSON.stringify([delivery?.stops, Array.from(delivery?.positions ?? [])])
  const points = useMemo(
    () =>
      clients.flatMap((client) => {
        const point = clientMapPoint(client.gps, client.stage)
        return point ? [{ client, ...point }] : []
      }),
    [pointKey],
  )

  useEffect(() => {
    let active = true
    setLocating(true)
    requestUserLocation(
      (position) => {
        if (!active) return
        setLocation(position)
        setLocationError('')
        setLocating(false)
      },
      (message) => {
        if (!active) return
        setLocationError(message)
        setLocating(false)
      },
    )
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    let map: LeafletMap | undefined
    const element = container.current
    if (!element) return
    void import('leaflet')
      .then((L) => {
        if (!active) return
        const leafletMap = L.map(element, { scrollWheelZoom: true })
        map = leafletMap
        const attribution =
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        const primaryTiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution,
          maxZoom: 19,
        })
        const fallbackTiles = L.tileLayer('https://tile.openstreetmap.de/{z}/{x}/{y}.png', {
          attribution,
          maxZoom: 19,
        })
        const alternateTiles = L.tileLayer('https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png', {
          attribution: attribution + ' &copy; <a href="https://carto.com/attributions">CARTO</a>',
          maxZoom: 19,
        })
        let fallbackActive = false
        let alternateActive = false
        primaryTiles.on('tileerror', () => {
          if (!active || fallbackActive) return
          fallbackActive = true
          leafletMap.removeLayer(primaryTiles)
          fallbackTiles.addTo(leafletMap)
        })
        fallbackTiles.on('tileerror', () => {
          if (!active || alternateActive) return
          alternateActive = true
          leafletMap.removeLayer(fallbackTiles)
          alternateTiles.addTo(leafletMap)
        })
        alternateTiles.on('tileerror', () => {
          if (active)
            setMapError('Картографические серверы не отвечают. Проверьте подключение к интернету.')
        })
        alternateTiles.on('tileload', () => {
          if (active) setMapError('')
        })
        fallbackTiles.on('tileload', () => {
          if (active) setMapError('')
        })
        primaryTiles.on('tileload', () => {
          if (active) setMapError('')
        })
        primaryTiles.addTo(leafletMap)
        const bounds: [number, number][] = []
        points.forEach(({ client, latitude, longitude, color }) => {
          const popup = document.createElement('div')
          const name = document.createElement('strong')
          name.textContent = client.name
          const stage = document.createElement('div')
          stage.textContent = client.stage
          const address = document.createElement('div')
          address.textContent = client.address || client.gps
          const link = document.createElement('a')
          link.href = '#/clients/' + client.id
          link.textContent = 'Открыть клиента'
          popup.append(name, stage, address, link)
          L.circleMarker([latitude, longitude], {
            radius: 8,
            color: '#ffffff',
            weight: 2,
            fillColor: color,
            fillOpacity: 1,
          })
            .bindPopup(popup)
            .addTo(leafletMap)
          bounds.push([latitude, longitude])
        })
        if (delivery) {
          const line: [number, number][] = []
          for (const s of [...delivery.stops].sort(
            (a, b) =>
              (delivery.positions.get(a.gps) ?? Infinity) - (delivery.positions.get(b.gps) ?? Infinity),
          )) {
            const pos: [number, number] = [s.latitude, s.longitude]
            const number = delivery.positions.get(s.gps)
            const popup = document.createElement('div')
            popup.className = 'deliveryPopup'
            for (const o of s.orders) {
              const link = document.createElement('a')
              link.href = '#/orders/' + o.id
              link.textContent = o.name + ' · № ' + o.number
              const address = document.createElement('div')
              address.textContent = o.address
              popup.append(link, address)
            }
            const icon = L.divIcon({
              className: 'visitPin' + (number ? ' planned' : ''),
              html: number ? String(number) : String(s.orders.length),
              iconSize: [30, 30],
            })
            L.marker(pos, {
              icon,
              title: (number ? 'Визит ' + number + ' · ' : '') + s.orders.map((o) => o.name).join(', '),
            })
              .bindPopup(popup, { maxHeight: 200 })
              .addTo(leafletMap)
            bounds.push(pos)
            if (number) line.push(pos)
          }
          if (line.length > 1)
            L.polyline(line, {
              weight: 3,
              color: '#6048de',
              dashArray: '6 6',
              interactive: false,
            }).addTo(leafletMap)
        }
        if (location) {
          L.circle([location.latitude, location.longitude], {
            radius: Math.min(location.accuracy, 500),
            color: '#2563eb',
            fillColor: '#60a5fa',
            fillOpacity: 0.12,
            weight: 1,
          }).addTo(leafletMap)
          L.circleMarker([location.latitude, location.longitude], {
            radius: 8,
            color: '#ffffff',
            weight: 2,
            fillColor: '#2563eb',
            fillOpacity: 1,
          })
            .bindPopup('Моё местоположение')
            .addTo(leafletMap)
          if (!delivery || !bounds.length) bounds.push([location.latitude, location.longitude])
        }
        if (bounds.length === 1) leafletMap.setView(bounds[0], 14)
        else if (bounds.length > 1)
          leafletMap.fitBounds(bounds, {
            paddingTopLeft: [32, 110],
            paddingBottomRight: [32, 85],
            maxZoom: 13,
          })
        else leafletMap.setView([55.751244, 37.618423], 4)
        requestAnimationFrame(() => {
          if (active) leafletMap.invalidateSize()
        })
      })
      .catch((error: unknown) => {
        if (active)
          setMapError(
            'Не удалось открыть карту: ' +
              (error instanceof Error ? error.message : 'неизвестная ошибка'),
          )
      })
    return () => {
      active = false
      map?.remove()
    }
  }, [location, points, deliveryKey])

  return (
    <section className="clientMap">
      <div className="clientMapHeader">
        <button className="icon" aria-label="Закрыть карту" title="Закрыть карту" onClick={onClose}>
          <X />
        </button>
        <div className="clientMapTitle">
          <strong>
            {delivery ? 'Доставки · ' + shortDate(delivery.date) : 'Торговые точки на карте'}
          </strong>
          <small>
            {delivery ? (
              <>
                Точек · {delivery.stops.length} · Без GPS ·{' '}
                {delivery.total - delivery.stops.reduce((n, s) => n + s.orders.length, 0)}
              </>
            ) : (
              <>
                С GPS: {points.length} из {clients.length}; без координат:{' '}
                {clients.length - points.length}
              </>
            )}
          </small>
        </div>
        <button
          className="icon"
          aria-label="Обновить моё местоположение"
          title="Обновить моё местоположение"
          disabled={locating}
          onClick={() => {
            setLocating(true)
            setLocationError('')
            requestUserLocation(
              (position) => {
                setLocation(position)
                setLocationError('')
                setLocating(false)
              },
              (message) => {
                setLocationError(message)
                setLocating(false)
                notify(message, true)
              },
            )
          }}
        >
          <LocateFixed />
        </button>
      </div>
      {(locationError || mapError || (!location && locating)) && (
        <div className="clientMapNotices">
          {locationError && <small className="clientMapError">{locationError}</small>}
          {mapError && <small className="clientMapError">{mapError}</small>}
          {!location && locating && <small>Определяем ваше местоположение…</small>}
        </div>
      )}
      <div
        ref={container}
        className="clientMapCanvas"
        aria-label={delivery ? 'Карта заявок' : 'Карта торговых точек'}
      />
      <div className="clientMapLegend">
        {(delivery
          ? [
              ...(delivery.positions.size ? [{ label: 'Номер визита', color: '#6048de' }] : []),
              { label: 'Количество заявок', color: '#087d71' },
              legend[5],
            ]
          : legend
        ).map((item) => (
          <span key={item.label}>
            <i style={{ backgroundColor: item.color }} />
            {item.label}
          </span>
        ))}
      </div>
    </section>
  )
}

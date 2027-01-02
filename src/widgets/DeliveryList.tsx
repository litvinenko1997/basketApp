import { Driving } from './Driving'
import { orderByHours } from '@/features/orders/orderByHours'
import { createPortal } from 'react-dom'
import { useState, useRef, useEffect } from 'react'
import { Route, LocateFixed, RotateCcw } from 'lucide-react'
import type { Order } from '@/types/Order'
import { planVisits, type LocationPoint } from '@/features/orders/planVisits'
import { visitPlans } from '@/features/orders/visitPlans'
import type { deliveryStops } from '@/features/orders/deliveryStops'
import { requestUserLocation } from '@/features/clients/requestUserLocation'
import { ClientMap } from '@/features/clients/ClientMap'
import { OrdersList } from './OrdersList'
import { notify } from '@/shared/lib/notify'

export function DeliveryList({
  date,
  rows,
  deliveries,
  routeTools,
  showMap,
  closeMap,
}: {
  date: string
  rows: Order[]
  deliveries: ReturnType<typeof deliveryStops>
  routeTools: HTMLSpanElement | null
  showMap: boolean
  closeMap: () => void
}) {
  const { stops, keys } = deliveries
  const [route, setRoute] = useState(() => visitPlans(date)),
    [expanded, setExpanded] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [manual, setManual] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const current = useRef(stops)
  current.current = stops
  const actions = {
    save: (start?: LocationPoint) => {
      if (!mounted.current) return
      setBusy(false)
      setError('')
      setManual(false)
      const next = start
        ? orderByHours(planVisits(start, current.current), current.current, date, manual)
        : []
      setRoute(next)
      setExpanded(false)
      try {
        visitPlans(date, next)
      } catch {
        notify('Не удалось сохранить порядок на устройстве.', true)
      }
    },
  }
  const positions = new Map(route.map((gps, i) => [gps, i + 1]))
  const planned = route.length > 0
  const missing = keys.size - stops.reduce((n, s) => n + s.orders.length, 0)
  const unplanned = stops.filter((s) => !positions.has(s.gps)).length
  const needsRoute = !planned || unplanned > 0
  const ranks = new Map(
    Array.from(keys, ([id, gps]) => [
      id,
      positions.get(gps) ?? (gps ? route.length + 1 : route.length + 2),
    ]),
  )
  const ordered = planned
    ? [...rows].sort((a, b) => (ranks.get(a.id) ?? Infinity) - (ranks.get(b.id) ?? Infinity))
    : rows
  return (
    <>
      <Driving
        date={date}
        route={route}
        stops={stops}
        move={(gps) => {
          const next = [...route.filter((s) => s !== gps), gps]
          setRoute(next)
          visitPlans(date, next)
        }}
      />
      {keys.size > 0 &&
        !needsRoute &&
        routeTools &&
        createPortal(
          <button
            type="button"
            className={'icon shortAction' + (expanded ? ' tint' : '')}
            aria-label="Настроить маршрут"
            title="Настроить маршрут"
            aria-expanded={expanded}
            disabled={busy}
            onClick={() => setExpanded(!expanded)}
          >
            <Route />
          </button>,
          routeTools,
        )}
      {keys.size > 0 && (needsRoute || expanded) && (
        <div className="deliveryPlan" aria-label="Доставки за выбранный день">
          <div className="row spread wrap">
            <strong>
              <Route size={16} /> Доставка · {keys.size}
            </strong>
            <div className="row smallGap">
              {planned && (
                <button
                  className="icon"
                  disabled={busy}
                  aria-label="Сбросить маршрут"
                  title="Обычный порядок"
                  onClick={() => actions.save()}
                >
                  <RotateCcw />
                </button>
              )}
              {stops.length > 0 && (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => {
                    setBusy(true)
                    setError('')
                    requestUserLocation(actions.save, (message) => {
                      if (mounted.current) {
                        setError(message)
                        setBusy(false)
                        setManual(true)
                      }
                    })
                  }}
                >
                  <LocateFixed />
                  {busy ? 'Ищем GPS…' : planned ? 'Перестроить' : 'Построить маршрут'}
                </button>
              )}
            </div>
          </div>
          <small>
            Точек с GPS · {stops.length}
            {stops.length > 0 && ' · Без дорог и пробок. Ориентир по графику · 15 мин на точку.'}
          </small>
          {planned && unplanned > 0 && (
            <small className="warning">
              Новых точек вне маршрута · {unplanned}. Перестройте маршрут.
            </small>
          )}
          {missing > 0 && (
            <small className="warning">Без GPS · {missing}. Добавьте GPS у клиента.</small>
          )}
          {error && <small role="alert">{error}</small>}
          {stops.length > 0 &&
            !busy &&
            (manual ? (
              <select
                aria-label="Первая точка"
                value=""
                onChange={(e) => {
                  const stop = stops.find((s) => s.gps === e.target.value)
                  if (stop) actions.save(stop)
                }}
              >
                <option value="">Выберите первую точку</option>
                {stops.map((s) => (
                  <option key={s.gps} value={s.gps}>
                    {s.orders[0].name} · {s.orders[0].address}
                  </option>
                ))}
              </select>
            ) : (
              <button className="link" onClick={() => setManual(true)}>
                Выбрать первую точку вручную
              </button>
            ))}
        </div>
      )}
      {showMap && (
        <ClientMap
          clients={[]}
          delivery={{ stops, positions, date, total: keys.size }}
          onClose={closeMap}
        />
      )}
      <OrdersList
        orders={ordered}
        visits={
          new Map(
            Array.from(keys, ([id, gps]) => [
              id,
              !gps
                ? 'Без GPS'
                : positions.has(gps)
                  ? 'Визит ' + positions.get(gps)
                  : planned
                    ? 'Вне маршрута'
                    : '',
            ]),
          )
        }
      />
    </>
  )
}

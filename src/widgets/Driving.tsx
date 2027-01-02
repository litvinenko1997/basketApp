import { orderAmount } from '@/entities/orders/orderAmount'
import { useEffect, useState, useRef } from 'react'
import { useData } from '@/shared/db/useData'
import { OrderRow } from '@/entities/orders/OrderRow'
import { isOpen } from '@/entities/orders/isOpen'
import { posted } from '@/entities/orders/posted'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { sendDiscussion } from '@/features/orders/sendDiscussion'
import { notify } from '@/shared/lib/notify'
import { money } from '@/shared/lib/money'
import { db } from '@/shared/db/db'
import { useLiveQuery } from 'dexie-react-hooks'
import { requestUserLocation } from '@/features/clients/requestUserLocation'
import type { Stop, LocationPoint } from '@/features/orders/planVisits'
export function Driving({
  date,
  route,
  stops,
  move,
}: {
  date: string
  route: string[]
  stops: Stop[]
  move: (gps: string) => void
}) {
  const { orders, clients, today } = useData()
  const [active, set] = useState(false),
    [alerts, toggle] = useState(false),
    [location, locate] = useState<LocationPoint>()
  const sent = useRef(new Set<string>())
  const plan = orders.filter((o) => o.date === date && posted(o)),
    left = plan.filter(isOpen)
  const remaining = route.flatMap((key) => stops.filter((s) => s.gps === key))
  const stop = remaining[0]
  const next = stop?.orders[0]
  const order = left.find((o) => o.id === next?.id)
  const client = clients.find((c) => c.id === order?.clientId)
  const notes = useLiveQuery(() => db.discussions.toArray(), []) ?? []
  const skipped =
    useLiveQuery(
      () =>
        db.journal
          .where('subject')
          .equals('route:' + date)
          .reverse()
          .sortBy('time'),
      [date],
    ) ?? []
  useEffect(() => {
    if (!active || !next) return
    locate(undefined)
    let alive = true
    requestUserLocation(
      (pos) => {
        if (alive) locate(pos)
      },
      () => {},
    )
    return () => {
      alive = false
    }
  }, [active, next?.id])
  useEffect(() => {
    if (
      !alerts ||
      !active ||
      !order ||
      !client?.portalLogin ||
      sent.current.has(order.id) ||
      notes.some((n) => n.orderId === order.id && n.kind === 'near')
    )
      return
    sent.current.add(order.id)
    void sendDiscussion(
      order,
      'near',
      'Вы следующие в маршруте. Подготовьтесь к получению заказа.',
    ).catch((e) => {
      sent.current.delete(order.id)
      notify(e.message, true)
    })
  }, [alerts, active, order?.id, client?.portalLogin, notes.length])
  if (!plan.length || date !== today) return null
  const km =
    location && stop
      ? 111.2 *
        Math.hypot(
          location.latitude - stop.latitude,
          (location.longitude - stop.longitude) * Math.cos((stop.latitude * Math.PI) / 180),
        )
      : undefined
  return (
    <div className="stack">
      <div className="row spread wrap">
        <small>
          Доставлено {plan.filter(shipmentDay).length} из {plan.length} · Осталось {left.length} ·{' '}
          {money(left.reduce((n, o) => n + orderAmount(o), 0))}
        </small>
        {order && (
          <button className="tint" onClick={() => set(!active)}>
            {active ? 'Свернуть рейс' : 'В пути'}
          </button>
        )}
      </div>
      {active && order && stop && (
        <section className="panel stack">
          <strong>
            Следующая остановка {km !== undefined ? '· ' + km.toFixed(1) + ' км по прямой' : ''}
          </strong>
          <small>
            {client?.hours} · Заявок на точке {stop.orders.length}
          </small>
          <OrderRow order={order} client={client} visit={'Визит ' + (route.indexOf(stop.gps) + 1)} />
          <label className="check">
            <input type="checkbox" checked={alerts} onChange={(e) => toggle(e.target.checked)} />
            Уведомлять следующего клиента при смене точки
          </label>
          {remaining.length > 1 && (
            <button
              onClick={() => {
                const reason = prompt('Почему переносим точку в конец маршрута?')?.trim()
                if (reason) {
                  move(stop.gps)
                  void db.journal.put({
                    id: crypto.randomUUID(),
                    time: Date.now(),
                    subject: 'route:' + date,
                    title: next.name,
                    description: reason,
                  })
                }
              }}
            >
              Пропустить точку
            </button>
          )}
          {skipped.map((n) => (
            <small key={n.id}>
              {n.title} · {n.description}
            </small>
          ))}
        </section>
      )}
    </div>
  )
}

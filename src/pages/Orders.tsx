import { orderAmount } from '@/entities/orders/orderAmount'
import { useEntryState } from '@/shared/lib/useEntryState'
import { db } from '@/shared/db/db'
import { Trip } from '@/widgets/Trip'
import { DeliveryList } from '@/widgets/DeliveryList'
import { deliveryStops } from '@/features/orders/deliveryStops'
import { Map as MapIcon } from 'lucide-react'
import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { useLiveQuery } from 'dexie-react-hooks'
import { getCart } from '@/features/orders/getCart'
import { Search } from '@/shared/ui/Search'
import { SelectFilter } from '@/shared/ui/SelectFilter'
import { Status } from '@/types/Status'
import { matches } from '@/shared/lib/matches'
import { OrdersList } from '@/widgets/OrdersList'
import { shiftDate } from '@/shared/lib/shiftDate'
import { Plus, ChevronLeft, ChevronRight, ShoppingBasket, Filter } from 'lucide-react'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { posted } from '@/entities/orders/posted'
import { isOpen } from '@/entities/orders/isOpen'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { visitQueue } from '@/entities/clients/visitQueue'
import { ProductionActions } from '@/features/pdf/ProductionActions'
import { VisitQueue } from '@/widgets/VisitQueue'
import { ReturnDeliveryTasks } from '@/widgets/ReturnDeliveryTasks'
import { shortDate } from '@/shared/lib/shortDate'
export function Orders() {
  const { orders, returns, today, clients } = useData(),
    buyers = new Map(clients.map((c) => [c.id, c])),
    cart = useLiveQuery(getCart, [])
  const conversations = useLiveQuery(() => db.discussions.toArray(), []) ?? []
  const [q, search] = useEntryState('order.q', ''),
    [status, filter] = useEntryState('order.status', ''),
    [date, set] = useEntryState<string | undefined>('order.date', undefined),
    [tab, switchTo] = useEntryState('order.tab', 'В работе')
  const [routeTools, setRouteTools] = useState<HTMLSpanElement | null>(null)
  const [mapDate, setMapDate] = useState('')
  const d = date ?? today
  const counts = new Map<string, number>()
  for (const order of orders) {
    const day = shipmentDay(order) || order.date
    counts.set(day, (counts.get(day) ?? 0) + 1)
  }
  const week = Array.from({ length: 7 }, (_, i) => shiftDate(d || today, i - 3))
  const tomorrow = shiftDate(today, 1)
  const datePreset = !d ? 'all' : d === today ? 'today' : d === tomorrow ? 'tomorrow' : 'custom'
  const productionOrders =
    d && tab === 'В работе' ? orders.filter((o) => posted(o) && isOpen(o) && o.date === d) : []
  const deliveries = deliveryStops(productionOrders, buyers)
  const pending = d && tab === 'В работе' ? visitQueue(clients, orders, today, d) : []
  const active = orders.filter((o) => isOpen(o) && (!d || d === o.date))
  const completed = orders
    .filter((o) => shipmentDay(o) && (!d || d === shipmentDay(o)))
    .sort((a, b) => shipmentDay(b)!.localeCompare(shipmentDay(a)!))
  const cancelled = orders.filter((o) => o.status === 'Отменён' && (!d || d === o.date))
  const tabOptions = [
    { name: 'В работе', count: active.length },
    { name: 'Выполнены', count: completed.length },
    { name: 'Отменены', count: cancelled.length },
  ]
  const rows = (tab === 'Выполнены' ? completed : tab === 'Отменены' ? cancelled : active).filter(
    (o) =>
      (!status || o.status === status) &&
      matches(
        q,
        buyers.get(o.clientId)?.name ?? '',
        buyers.get(o.clientId)?.address ?? '',
        o.buyer.name,
        o.buyer.address,
        o.number,
        o.buyer.outlet,
        ...o.lines.flatMap((l) => [l.name, l.sku]),
      ),
  )
  const visibleOrders = new Map(rows.map((o) => [o.id, o.clientId]))
  const needsReply = conversations.filter(
    (m) => m.kind === 'change' && !m.answer && visibleOrders.get(m.orderId) === m.clientId,
  )
  return (
    <div className="stack ordersPage">
      <div className="row wrap toolbar slimTools">
        <Search
          value={q}
          change={search}
          placeholder={deliveries.keys.size ? 'Поиск' : 'Поиск заявок'}
        />
        <div className="ordersToolbarButtons">
          <div
            className={'auto ordersStatusFilter' + (status ? ' active' : '')}
            title={status || 'Фильтр по статусу'}
          >
            <Filter aria-hidden="true" />
            <SelectFilter
              label="Все статусы"
              values={Status.options.filter((s) =>
                tab === 'В работе'
                  ? !['Отгружен', 'Отменён'].includes(s)
                  : tab === 'Выполнены'
                    ? ['Отгружен', 'Оплачен', 'Частично оплачен'].includes(s)
                    : s === 'Отменён',
              )}
              value={status}
              change={filter}
            />
          </div>
          <div className="row ordersToolbarActions">
            {deliveries.keys.size > 0 && (
              <button
                type="button"
                className="icon shortAction deliveryPlanButton"
                title="Карта доставок"
                aria-label="Карта доставок"
                onClick={() => setMapDate(d)}
              >
                <MapIcon />
              </button>
            )}
            <span style={{ display: 'contents' }} ref={setRouteTools} />
            {!!(productionOrders.length || pending.length) && (
              <ProductionActions key={d} date={d} orders={productionOrders} blocked={!!pending.length} />
            )}
            <a
              className="btn primary shortAction"
              title="Новый заказ"
              aria-label="Новый заказ"
              href={d ? '#/orders/new?date=' + d : '#/orders/new'}
            >
              <Plus />
              <span>Новый заказ</span>
            </a>
          </div>
        </div>
        <div className="ordersToolbarFilters">
          <select
            className="datePresetSelect"
            aria-label="Период заявок"
            value={datePreset}
            onChange={(e) => {
              if (e.target.value === 'today') set(undefined)
              else if (e.target.value === 'tomorrow') set(tomorrow)
              else if (e.target.value === 'all') set('')
            }}
          >
            <option value="today">Сегодня</option>
            <option value="tomorrow">Завтра</option>
            <option value="all">Все даты</option>
            {datePreset === 'custom' && <option value="custom">{shortDate(d)}</option>}
          </select>
          <select
            className="orderTabSelect"
            aria-label="Раздел заявок"
            value={tab}
            onChange={(e) => {
              switchTo(e.target.value)
              filter('')
            }}
          >
            {tabOptions.map(({ name }) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {!!cart?.lines.length && (
        <a href="#/orders/new" className="btn tint">
          <ShoppingBasket />
          Продолжить черновик · {cart.lines.length}
        </a>
      )}
      <section className="panel stack calendarPanel">
        <div className="row spread wrap">
          <div className="dateSelect orderWeek">
            <button
              type="button"
              className="icon"
              aria-label="Предыдущий день"
              onClick={() => set(shiftDate(d || today, -1))}
            >
              <ChevronLeft />
            </button>
            {week.map((day) => {
              const count = counts.get(day) ?? 0
              const weekday = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'][
                new Date(day + 'T12:00:00').getDay()
              ]
              const caption = weekday + ', ' + shortDate(day) + ', всего заявок — ' + count
              const content = (
                <>
                  <span>{weekday}</span>

                  <span className="dayCount">{count}</span>
                </>
              )
              return day === d ? (
                <label
                  className="weekDate selected"
                  key={day}
                  title={caption + '. Выбрать дату'}
                  aria-current="date"
                >
                  {content}
                  <input
                    type="date"
                    aria-label="Дата заявки"
                    aria-description={caption}
                    value={d}
                    onClick={(e) => {
                      if (e.currentTarget.showPicker && navigator.userActivation?.isActive)
                        e.currentTarget.showPicker()
                    }}
                    onChange={(e) => set(e.target.value)}
                  />
                </label>
              ) : (
                <button
                  type="button"
                  className="weekDate"
                  key={day}
                  aria-label={caption}
                  title={caption}
                  onClick={() => set(day)}
                >
                  {content}
                </button>
              )
            })}
            {!d && (
              <input
                type="date"
                hidden
                aria-label="Дата заявки"
                value=""
                onChange={(e) => set(e.target.value)}
              />
            )}
            <button
              type="button"
              className="icon"
              aria-label="Следующий день"
              onClick={() => set(shiftDate(d || today, 1))}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="seg datePresetButtons">
            <button className={d === today ? 'active' : ''} onClick={() => set(undefined)}>
              Сегодня
            </button>
            <button className={d === tomorrow ? 'active' : ''} onClick={() => set(tomorrow)}>
              Завтра
            </button>
            <button className={!d ? 'active' : ''} onClick={() => set('')}>
              Все даты
            </button>
          </div>
        </div>
        <div className="seg orderTabs">
          {tabOptions.map(({ name, count }) => (
            <button
              key={name}
              className={tab === name ? 'active' : ''}
              onClick={() => {
                switchTo(name)
                filter('')
              }}
            >
              {name} <span>{count}</span>
            </button>
          ))}
        </div>
        {tab === 'Выполнены' && <small>Выбрана фактическая дата отгрузки.</small>}
      </section>
      {needsReply.length > 0 && tab === 'В работе' && (
        <details className="panel">
          <summary>Запросы на изменение · {needsReply.length}</summary>
          {needsReply.map((m) => (
            <p key={m.id}>
              <a className="link" href={'#/orders/' + m.orderId}>
                {buyers.get(m.clientId)?.name} · {m.text}
              </a>
            </p>
          ))}
        </details>
      )}
      {d && tab === 'В работе' && <VisitQueue key={'contacts-' + d} rows={pending} plan />}
      <section className="panel stack">
        <div className="row spread">
          <h2>Заявки · {rows.length}</h2>
          <b>{money(sum(rows.map((o) => orderAmount(o))))}</b>
        </div>
        {d && tab === 'В работе' ? (
          <DeliveryList
            key={d}
            rows={rows}
            date={d}
            deliveries={deliveries}
            routeTools={routeTools}
            showMap={mapDate === d}
            closeMap={() => setMapDate('')}
          />
        ) : (
          <OrdersList orders={rows} />
        )}
      </section>
      {d && tab === 'В работе' && <Trip key={'trip-' + d} date={d} />}
      {tab === 'В работе' && (
        <ReturnDeliveryTasks
          records={returns
            .filter(
              (record) =>
                record.deliveryMode === 'standalone' &&
                !record.deliveredOn &&
                (!d || record.deliveryDate === d),
            )
            .sort(
              (a, b) =>
                (a.deliveryDate ?? '').localeCompare(b.deliveryDate ?? '') ||
                a.number.localeCompare(b.number, 'ru'),
            )}
        />
      )}
    </div>
  )
}

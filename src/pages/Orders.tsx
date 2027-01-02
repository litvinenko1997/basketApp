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
import { Plus, ChevronLeft, ChevronRight, ShoppingBasket, Filter, CalendarDays } from 'lucide-react'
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
  const needsReply = conversations.filter(
    (m) =>
      m.kind === 'change' &&
      !m.answer &&
      orders.some((o) => o.id === m.orderId && isOpen(o) && o.clientId === m.clientId),
  )
  const [q, search] = useState(''),
    [status, filter] = useState(''),
    [date, set] = useState<string>(),
    [tab, switchTo] = useState('В работе')
  const [routeTools, setRouteTools] = useState<HTMLSpanElement | null>(null)
  const [mapDate, setMapDate] = useState('')
  const d = date ?? today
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
        ...o.lines.map((l) => l.name),
      ),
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
            {datePreset === 'custom' && <option value="custom">Выбранная дата</option>}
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
          <div className="row dateSelect">
            <button
              type="button"
              className="icon"
              aria-label="Предыдущий день"
              onClick={() => set(shiftDate(d || today, -1))}
            >
              <ChevronLeft />
            </button>
            <label className="dateValue">
              <CalendarDays aria-hidden="true" />
              <span>{d ? shortDate(d) : 'Все даты'}</span>
              <input
                type="date"
                aria-label="Дата заявки"
                value={d}
                onChange={(e) => set(e.target.value)}
              />
            </label>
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
      {d && tab === 'В работе' && <VisitQueue key={d} rows={pending} plan />}
      <section className="panel stack">
        <div className="row spread">
          <h2>Заявки · {rows.length}</h2>
          <b>
            {money(sum(rows.filter(posted).map((o) => Math.max(0, o.total - (o.returnCredit ?? 0)))))}
          </b>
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
      {d && tab === 'В работе' && <Trip key={d} date={d} />}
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

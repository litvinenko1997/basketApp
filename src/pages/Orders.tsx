import { Production } from '@/widgets/Production'
import { Deliveries } from '@/widgets/Deliveries'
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
import { Plus, ChevronLeft, ChevronRight, ShoppingBasket } from 'lucide-react'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { posted } from '@/entities/orders/posted'
import { isOpen } from '@/entities/orders/isOpen'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export function Orders() {
  const { orders, today, clients } = useData(),
    buyers = new Map(clients.map((c) => [c.id, c])),
    cart = useLiveQuery(getCart, [])
  const [q, search] = useState(''),
    [status, filter] = useState(''),
    [date, set] = useState<string>(),
    [tab, switchTo] = useState('В работе')
  const d = date ?? today
  const active = orders.filter((o) => isOpen(o) && (!d || d === o.date))
  const completed = orders
    .filter((o) => shipmentDay(o) && (!d || d === shipmentDay(o)))
    .sort((a, b) => shipmentDay(b)!.localeCompare(shipmentDay(a)!))
  const cancelled = orders.filter((o) => o.status === 'Отменён' && (!d || d === o.date))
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
        <Search value={q} change={search} placeholder="Поиск заявок" />
        <div className="auto">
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
        <a
          className="btn primary shortAction"
          title="Новый заказ"
          aria-label="Новый заказ"
          href="#/orders/new"
        >
          <Plus />
          <span>Новый заказ</span>
        </a>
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
              className="icon"
              aria-label="Предыдущий день"
              onClick={() => set(shiftDate(d || today, -1))}
            >
              <ChevronLeft />
            </button>
            <input
              type="date"
              aria-label="Дата заявки"
              value={d}
              onChange={(e) => set(e.target.value)}
            />
            <button
              className="icon"
              aria-label="Следующий день"
              onClick={() => set(shiftDate(d || today, 1))}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="seg">
            <button className={d === today ? 'active' : ''} onClick={() => set(undefined)}>
              Сегодня
            </button>
            <button
              className={d === shiftDate(today, 1) ? 'active' : ''}
              onClick={() => set(shiftDate(today, 1))}
            >
              Завтра
            </button>
            <button className={!d ? 'active' : ''} onClick={() => set('')}>
              Все даты
            </button>
          </div>
        </div>
        <div className="seg orderTabs">
          {['В работе', 'Выполнены', 'Отменены'].map((t, i) => (
            <button
              key={t}
              className={tab === t ? 'active' : ''}
              onClick={() => {
                switchTo(t)
                filter('')
              }}
            >
              {t} <span>{[active, completed, cancelled][i].length}</span>
            </button>
          ))}
        </div>
        {tab === 'Выполнены' && <small>Выбрана фактическая дата отгрузки.</small>}
      </section>
      {d && tab === 'В работе' && (
        <>
          <Production key={d} date={d} orders={orders} />
          <Deliveries orders={active.filter(posted)} />
        </>
      )}
      <section className="panel stack">
        <div className="row spread">
          <h2>Заявки · {rows.length}</h2>
          <b>{money(sum(rows.filter(posted).map((o) => o.total)))}</b>
        </div>
        <OrdersList orders={rows} />
      </section>
    </div>
  )
}

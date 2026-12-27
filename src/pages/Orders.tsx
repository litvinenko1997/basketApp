import { Production } from '@/widgets/Production'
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
export function Orders() {
  const { orders, today } = useData(),
    cart = useLiveQuery(getCart, [])
  const [q, search] = useState(''),
    [status, filter] = useState(''),
    [date, set] = useState<string>()
  const d = date ?? today
  const rows = orders.filter(
    (o) =>
      (!status || o.status === status) &&
      (!d || d === o.date) &&
      matches(q, o.buyer.name, o.number, o.buyer.outlet, ...o.lines.map((l) => l.name)),
  )
  return (
    <div className="stack">
      <div className="row wrap toolbar">
        <Search value={q} change={search} placeholder="Клиент, номер или товар" />
        <div className="auto">
          <SelectFilter label="Все статусы" values={Status.options} value={status} change={filter} />
        </div>
        <a className="btn primary" href="#/orders/new">
          <Plus />
          Новый заказ
        </a>
      </div>
      {!!cart?.lines.length && (
        <a href="#/orders/new" className="btn tint">
          <ShoppingBasket />
          Продолжить черновик · {cart.lines.length}
        </a>
      )}
      {d && <Production date={d} orders={orders} />}
      <section className="panel stack">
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
        <div className="row spread">
          <h2>Заявки · {rows.length}</h2>
          <b>{money(sum(rows.filter(posted).map((o) => o.total)))}</b>
        </div>
        <OrdersList orders={rows} />
      </section>
    </div>
  )
}

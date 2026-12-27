import { inactiveSince } from '@/entities/clients/inactiveSince'
import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { matches } from '@/shared/lib/matches'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { paymentTerm } from '@/entities/orders/paymentTerm'
import { PaymentTerm } from '@/types/PaymentTerm'
import { payments } from '@/entities/metrics/payments'
import { SelectFilter } from '@/shared/ui/SelectFilter'
import { Search } from '@/shared/ui/Search'
import { ClientCard } from '@/entities/clients/ClientCard'
import { Empty } from '@/shared/ui/Empty'
import { UserPlus, SlidersHorizontal } from 'lucide-react'
import { visitsToday } from '@/entities/clients/visitsToday'
export function Clients() {
  const { clients, orders, returns, today, settings } = useData()
  const idleDays = settings.inactivityDays ?? 30,
    absence = inactiveSince(orders, today, idleDays)
  const [q, search] = useState(''),
    [open, toggle] = useState(false),
    [filters, set] = useState<Record<string, string>>({})
  const fields = ['localityType', 'locality', 'street', 'house', 'district', 'kind', 'stage'] as const
  const rows = clients
    .filter(
      (c) =>
        matches(q, c.name, c.address, c.outlet, c.contact, c.phone, c.inn) &&
        fields.every((f) => !filters[f] || filters[f] === c[f]) &&
        (!filters.missing || absence.has(c.id)) &&
        (!filters.first || !orders.some((o) => o.clientId === c.id && shipmentDay(o))) &&
        (!filters.tasks || c.nextDate) &&
        (!filters.pay || paymentTerm(c) === filters.pay) &&
        (!filters.visit || visitsToday([c], today).length),
    )
    .map((client) => {
      const sales = orders
        .filter((o) => o.clientId === client.id && shipmentDay(o))
        .sort((a, b) => shipmentDay(b)!.localeCompare(shipmentDay(a)!))
      return { client, orders: sales, debt: payments(sales, returns, today).debt }
    })
    .filter((r) => !filters.debt || r.debt > 0)
  const count = Object.values(filters).filter(Boolean).length
  return (
    <div className="stack">
      <div className="row wrap toolbar slimTools">
        <Search value={q} change={search} placeholder="Клиент, адрес или телефон" />
        <button
          className={count ? 'icon tint' : 'icon'}
          aria-label="Фильтры"
          title="Фильтры"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          <SlidersHorizontal />
          {!!count && <sup>{count}</sup>}
        </button>
        <a
          className="btn primary shortAction"
          title="Новый клиент"
          aria-label="Новый клиент"
          href="#/clients/new"
        >
          <UserPlus />
          <span>Новый клиент</span>
        </a>
      </div>
      {open && (
        <section className="panel filters">
          {fields.map((f, i) => (
            <SelectFilter
              key={f}
              label={
                [
                  'Тип населённого пункта',
                  'Населённый пункт',
                  'Улица',
                  'Дом',
                  'Район',
                  'Тип точки',
                  'Этап работы',
                ][i]
              }
              value={filters[f] ?? ''}
              values={clients
                .filter((c) => fields.slice(0, i).every((k) => !filters[k] || c[k] === filters[k]))
                .map((c) => c[f])}
              change={(s) => {
                const v = { ...filters, [f]: s }
                for (const k of fields.slice(i + 1)) delete v[k]
                set(v)
              }}
            />
          ))}
          <SelectFilter
            label="Условия оплаты"
            value={filters.pay ?? ''}
            values={PaymentTerm.options}
            change={(s) => set({ ...filters, pay: s })}
          />
          <label className="check">
            <input
              type="checkbox"
              checked={!!filters.debt}
              onChange={(e) => set({ ...filters, debt: e.target.checked ? '1' : '' })}
            />
            Должники
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!filters.visit}
              onChange={(e) => set({ ...filters, visit: e.target.checked ? '1' : '' })}
            />
            Визиты сегодня
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!filters.tasks}
              onChange={(e) => set({ ...filters, tasks: e.target.checked ? '1' : '' })}
            />
            Запланирован контакт
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!filters.missing}
              onChange={(e) => set({ ...filters, missing: e.target.checked ? '1' : '', first: '' })}
            />
            Без заказов от {idleDays} дн.
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!filters.first}
              onChange={(e) => set({ ...filters, first: e.target.checked ? '1' : '', missing: '' })}
            />
            Ещё не покупали
          </label>
          <button onClick={() => set({})}>Сбросить фильтры</button>
        </section>
      )}
      <div className="cards">
        {rows.map((r, i) => (
          <ClientCard key={r.client.id} {...r} index={i} />
        ))}
      </div>
      {!rows.length && <Empty text="Клиенты не найдены" />}
    </div>
  )
}

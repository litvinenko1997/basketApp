import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { matches } from '@/shared/lib/matches'
import { posted } from '@/entities/orders/posted'
import { outstanding } from '@/entities/orders/outstanding'
import { sum } from '@/shared/lib/sum'
import { SelectFilter } from '@/shared/ui/SelectFilter'
import { Search } from '@/shared/ui/Search'
import { ClientCard } from '@/entities/clients/ClientCard'
import { Empty } from '@/shared/ui/Empty'
import { UserPlus, SlidersHorizontal } from 'lucide-react'
import { visitsToday } from '@/entities/clients/visitsToday'
export function Clients() {
  const { clients, orders, returns, today } = useData()
  const [q, search] = useState(''),
    [open, toggle] = useState(false),
    [filters, set] = useState<Record<string, string>>({})
  const fields = ['localityType', 'locality', 'street', 'house', 'district', 'kind', 'stage'] as const
  const rows = clients
    .filter(
      (c) =>
        matches(q, c.name, c.address, c.outlet, c.contact, c.phone, c.inn) &&
        fields.every((f) => !filters[f] || filters[f] === c[f]) &&
        (!filters.tasks || c.nextDate) &&
        (!filters.pay || (filters.pay === 'Отсрочка' ? !!c.days : !c.days)) &&
        (!filters.visit || visitsToday([c], today).length),
    )
    .map((client) => {
      const sales = orders.filter((o) => o.clientId === client.id && posted(o))
      return { client, orders: sales, debt: sum(sales.map((o) => Math.max(0, outstanding(o, returns)))) }
    })
    .filter((r) => !filters.debt || r.debt > 0)
  const count = Object.values(filters).filter(Boolean).length
  return (
    <div className="stack">
      <div className="row wrap toolbar">
        <Search value={q} change={search} placeholder="Клиент, адрес или телефон" />
        <button onClick={() => toggle(!open)}>
          <SlidersHorizontal />
          Фильтры {count || ''}
        </button>
        <a className="btn primary" href="#/clients/new">
          <UserPlus />
          Новый клиент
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
            values={['Предоплата', 'Отсрочка']}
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

import { inactiveSince } from '@/entities/clients/inactiveSince'
import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { matchesClient } from '@/entities/clients/matchesClient'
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
import { visitQueue } from '@/entities/clients/visitQueue'
import { VisitQueue } from '@/widgets/VisitQueue'
import { ClientImport } from '@/features/clients/import/ClientImport'
import { clientStages } from '@/entities/clients/clientStages'
export function Clients() {
  const { clients, orders, returns, today, settings } = useData()
  const idleDays = settings.inactivityDays ?? 30,
    absence = inactiveSince(orders, today, idleDays)
  const [q, search] = useState(''),
    [open, toggle] = useState(false),
    [filters, set] = useState<Record<string, string>>({})
  const [limit, more] = useState(36)
  const fields = ['localityType', 'locality', 'street', 'house', 'district', 'kind', 'route'] as const
  const salesByClient = new Map<string, typeof orders>()
  for (const o of orders)
    if (shipmentDay(o)) {
      const list = salesByClient.get(o.clientId) ?? []
      list.push(o)
      salesByClient.set(o.clientId, list)
    }
  const rows = clients
    .filter(
      (c) =>
        matchesClient(q, c) &&
        (!filters.stage || c.stage === filters.stage) &&
        (!filters.phone || (filters.phone === 'Есть телефон' ? !!c.phone : !c.phone)) &&
        (!filters.origin || (filters.origin === 'Из таблицы' ? !!c.source : !c.source)) &&
        fields.every((f) => !filters[f] || filters[f] === c[f]) &&
        (!filters.missing || absence.has(c.id)) &&
        (!filters.first || !salesByClient.has(c.id)) &&
        (!filters.tasks || c.nextDate) &&
        (!filters.pay || paymentTerm(c) === filters.pay) &&
        (!filters.visit || visitsToday([c], today).length),
    )
    .map((client) => {
      const sales = salesByClient.get(client.id) ?? []
      return { client, orders: sales, debt: payments(sales, returns, today).debt }
    })
    .filter((r) => !filters.debt || r.debt > 0)
  if (filters.route)
    rows.sort((a, b) =>
      (a.client.stop || '999999').localeCompare(b.client.stop || '999999', 'ru', { numeric: true }),
    )
  const count = Object.values(filters).filter(Boolean).length
  return (
    <div className="stack">
      <div className="row wrap toolbar slimTools">
        <Search
          value={q}
          change={(v) => {
            search(v)
            more(36)
          }}
          placeholder="Поиск клиентов"
        />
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
        <ClientImport
          done={() => {
            set({})
            more(36)
            search('')
            toggle(false)
          }}
        />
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
      {!!clients.length && (
        <div className="row spread clientCount">
          <select
            aria-label="Статус клиента"
            value={filters.stage ?? ''}
            onChange={(e) => {
              set({ ...filters, stage: e.target.value })
              more(36)
            }}
          >
            <option value="">Все статусы</option>
            {[...new Set([...clientStages, ...clients.map((c) => c.stage)])].map((s) => (
              <option key={s} value={s}>
                {s} · {clients.filter((c) => c.stage === s).length}
              </option>
            ))}
          </select>
          <small>
            Найдено {rows.length} из {clients.length}
          </small>
        </div>
      )}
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
                  'Рейс',
                ][i]
              }
              value={filters[f] ?? ''}
              values={clients
                .filter(
                  (c) => i > 3 || fields.slice(0, i).every((k) => !filters[k] || c[k] === filters[k]),
                )
                .map((c) => c[f] ?? '')}
              change={(s) => {
                const v = { ...filters, [f]: s }
                for (const k of fields.slice(i + 1, 4)) delete v[k]
                more(36)
                set(v)
              }}
            />
          ))}
          <SelectFilter
            label="Телефон"
            value={filters.phone ?? ''}
            values={['Есть телефон', 'Нет телефона']}
            change={(s) => set({ ...filters, phone: s })}
          />
          <SelectFilter
            label="Источник"
            value={filters.origin ?? ''}
            values={['Из таблицы', 'Вручную']}
            change={(s) => set({ ...filters, origin: s })}
          />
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
      {!q && !count && <VisitQueue rows={visitQueue(clients, orders, today)} />}
      <div className="cards">
        {rows.slice(0, limit).map((r, i) => (
          <ClientCard key={r.client.id} {...r} index={i} />
        ))}
      </div>
      {rows.length > limit && (
        <button className="moreClients" onClick={() => more(limit + 36)}>
          Показать ещё · осталось {rows.length - limit}
        </button>
      )}
      {!rows.length && <Empty text="Клиенты не найдены" />}
    </div>
  )
}

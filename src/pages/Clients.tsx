import { useEntryState } from '@/shared/lib/useEntryState'
import { inactiveSince } from '@/entities/clients/inactiveSince'
import { useEffect, useRef, useState } from 'react'
import { useData } from '@/shared/db/useData'
import { db } from '@/shared/db/db'
import { matchesClient } from '@/entities/clients/matchesClient'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { paymentTerm } from '@/entities/orders/paymentTerm'
import { PaymentTerm } from '@/types/PaymentTerm'
import { payments } from '@/entities/metrics/payments'
import { SelectFilter } from '@/shared/ui/SelectFilter'
import { MultiSelectFilter } from '@/shared/ui/MultiSelectFilter'
import { Search } from '@/shared/ui/Search'
import { ClientCard } from '@/entities/clients/ClientCard'
import { Empty } from '@/shared/ui/Empty'
import { UserPlus, SlidersHorizontal, Map as MapIcon } from 'lucide-react'
import { visitQueue } from '@/entities/clients/visitQueue'
import { VisitQueue } from '@/widgets/VisitQueue'
import { ClientImport } from '@/features/clients/import/ClientImport'
import { clientStages } from '@/entities/clients/clientStages'
import { task } from '@/shared/lib/task'
import { notify } from '@/shared/lib/notify'
import type { SavedClientFilters } from '@/types/SavedClientFilters'
import { closeMultiSelectFilters } from '@/shared/ui/closeMultiSelectFilters'
import { ClientMap } from '@/features/clients/ClientMap'
export function Clients() {
  const { clients, orders, returns, today, settings } = useData()
  const idleDays = settings.inactivityDays ?? 30,
    absence = inactiveSince(orders, today, idleDays)
  const [q, search] = useEntryState('clients.q', ''),
    [open, toggle] = useState(false),
    [filters, setFilters] = useState<Record<string, string>>({}),
    [draftFilters, setDraftFilters] = useState<Record<string, string>>({})
  const [selectedKinds, setSelectedKinds] = useState<string[]>([]),
    [draftKinds, setDraftKinds] = useState<string[]>([]),
    [selectedLocalities, setSelectedLocalities] = useState<string[]>([]),
    [draftLocalities, setDraftLocalities] = useState<string[]>([])
  const [filtersLoaded, setFiltersLoaded] = useState(false)
  const [showMap, toggleMap] = useState(false)
  const filterPanel = useRef<HTMLElement>(null)
  const [limit, more] = useEntryState('clients.limit', 36)
  const fields = ['localityType', 'locality', 'street', 'house', 'district', 'kind', 'route'] as const
  const kindOptions = [...new Set(clients.map((c) => c.kind).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'ru'),
  )
  useEffect(() => {
    let cancelled = false
    void db.clientFilters
      .get('clients')
      .then((saved) => {
        if (cancelled || !saved) return
        setFilters(saved.filters)
        setSelectedKinds(saved.kinds)
        setSelectedLocalities(saved.localities)
      })
      .catch((error: unknown) => {
        if (!cancelled)
          notify(
            'Не удалось загрузить сохранённые фильтры: ' +
              (error instanceof Error ? error.message : 'неизвестная ошибка'),
            true,
          )
      })
      .finally(() => {
        if (!cancelled) setFiltersLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])
  if (!filtersLoaded) return <div className="loading">Загрузка фильтров…</div>
  const salesByClient = new Map<string, typeof orders>()
  for (const o of orders)
    if (shipmentDay(o)) {
      const list = salesByClient.get(o.clientId) ?? []
      list.push(o)
      salesByClient.set(o.clientId, list)
    }
  const visits = visitQueue(clients, orders, today)
  const dueIds = new Set(visits.map((v) => v.client.id))
  const rows = clients
    .filter(
      (c) =>
        matchesClient(q, c) &&
        (!filters.stage || c.stage === filters.stage) &&
        (!filters.phone || (filters.phone === 'Есть телефон' ? !!c.phone : !c.phone)) &&
        (!filters.origin || (filters.origin === 'Из таблицы' ? !!c.source : !c.source)) &&
        fields.every((f) =>
          f === 'kind'
            ? !selectedKinds.length || selectedKinds.includes(c.kind)
            : f === 'locality'
              ? !selectedLocalities.length || selectedLocalities.includes(c.locality)
              : !filters[f] || filters[f] === c[f],
        ) &&
        (!filters.missing || absence.has(c.id)) &&
        (!filters.first || !salesByClient.has(c.id)) &&
        (!filters.tasks || c.nextDate) &&
        (!filters.pay || paymentTerm(c) === filters.pay) &&
        (!filters.visit || dueIds.has(c.id)),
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
  const count =
    Object.values(filters).filter(Boolean).length +
    (selectedKinds.length ? 1 : 0) +
    (selectedLocalities.length ? 1 : 0)
  return (
    <div className="stack">
      <div className="row wrap toolbar slimTools">
        <Search
          value={q}
          change={(v) => {
            search(v)
            more(36)
          }}
          placeholder="Поиск по названию, торговой точке, адресу или телефону"
        />
        <button
          className={count ? 'icon tint' : 'icon'}
          aria-label="Фильтры"
          title="Фильтры"
          aria-expanded={open}
          onClick={() => {
            if (!open) {
              setDraftFilters(filters)
              setDraftKinds(selectedKinds)
              setDraftLocalities(selectedLocalities)
            }
            toggle(!open)
          }}
        >
          <SlidersHorizontal />
          {!!count && <sup>{count}</sup>}
        </button>
        <button
          className={showMap ? 'icon tint' : 'icon'}
          aria-label={showMap ? 'Показать список клиентов' : 'Показать карту клиентов'}
          title={showMap ? 'Список клиентов' : 'Карта клиентов'}
          onClick={() => toggleMap(!showMap)}
        >
          <MapIcon />
        </button>
        <ClientImport
          done={() => {
            void db.clientFilters
              .delete('clients')
              .catch((error: unknown) =>
                notify(
                  'Не удалось удалить сохранённые фильтры: ' +
                    (error instanceof Error ? error.message : 'неизвестная ошибка'),
                  true,
                ),
              )
            setFilters({})
            setDraftFilters({})
            setSelectedKinds([])
            setDraftKinds([])
            setSelectedLocalities([])
            setDraftLocalities([])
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
            value={(open ? draftFilters : filters).stage ?? ''}
            onFocus={() => closeMultiSelectFilters(filterPanel.current)}
            onChange={(e) => {
              if (open) setDraftFilters({ ...draftFilters, stage: e.target.value })
              else {
                const next = { ...filters, stage: e.target.value }
                void task(async () => {
                  await db.clientFilters.put({
                    id: 'clients',
                    filters: next,
                    kinds: selectedKinds,
                    localities: selectedLocalities,
                  })
                  setFilters(next)
                  setDraftFilters(next)
                  more(36)
                })
              }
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
        <section
          className="panel filters"
          ref={filterPanel}
          onFocusCapture={(event) => {
            if (event.target instanceof HTMLSelectElement) closeMultiSelectFilters(filterPanel.current)
          }}
        >
          {fields.map((f, i) =>
            f === 'kind' ? (
              <MultiSelectFilter
                key={f}
                label="Тип точки"
                options={kindOptions}
                selected={draftKinds}
                change={setDraftKinds}
              />
            ) : f === 'locality' ? (
              <MultiSelectFilter
                key={f}
                label="Населённый пункт"
                options={clients
                  .filter((c) =>
                    fields.slice(0, i).every((k) => !draftFilters[k] || draftFilters[k] === c[k]),
                  )
                  .map((c) => c.locality)}
                selected={draftLocalities}
                change={(values) => {
                  setDraftLocalities(values)
                  const next = { ...draftFilters }
                  delete next.street
                  delete next.house
                  setDraftFilters(next)
                }}
              />
            ) : (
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
                value={draftFilters[f] ?? ''}
                values={clients
                  .filter(
                    (c) =>
                      i > 3 ||
                      fields
                        .slice(0, i)
                        .every((k) =>
                          k === 'locality'
                            ? !draftLocalities.length || draftLocalities.includes(c.locality)
                            : k === 'kind'
                              ? !draftKinds.length || draftKinds.includes(c.kind)
                              : !draftFilters[k] || draftFilters[k] === c[k],
                        ),
                  )
                  .map((c) => c[f] ?? '')}
                change={(s) => {
                  const v = { ...draftFilters, [f]: s }
                  for (const k of fields.slice(i + 1, 4)) delete v[k]
                  if (f === 'localityType') setDraftLocalities([])
                  setDraftFilters(v)
                }}
              />
            ),
          )}
          <SelectFilter
            label="Телефон"
            value={draftFilters.phone ?? ''}
            values={['Есть телефон', 'Нет телефона']}
            change={(s) => setDraftFilters({ ...draftFilters, phone: s })}
          />
          <SelectFilter
            label="Источник"
            value={draftFilters.origin ?? ''}
            values={['Из таблицы', 'Вручную']}
            change={(s) => setDraftFilters({ ...draftFilters, origin: s })}
          />
          <SelectFilter
            label="Условия оплаты"
            value={draftFilters.pay ?? ''}
            values={PaymentTerm.options}
            change={(s) => setDraftFilters({ ...draftFilters, pay: s })}
          />
          <label className="check">
            <input
              type="checkbox"
              checked={!!draftFilters.debt}
              onChange={(e) => setDraftFilters({ ...draftFilters, debt: e.target.checked ? '1' : '' })}
            />
            Должники
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!draftFilters.visit}
              onChange={(e) => setDraftFilters({ ...draftFilters, visit: e.target.checked ? '1' : '' })}
            />
            Визиты сегодня
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!draftFilters.tasks}
              onChange={(e) => setDraftFilters({ ...draftFilters, tasks: e.target.checked ? '1' : '' })}
            />
            Запланирован контакт
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!draftFilters.missing}
              onChange={(e) =>
                setDraftFilters({
                  ...draftFilters,
                  missing: e.target.checked ? '1' : '',
                  first: '',
                })
              }
            />
            Без заказов от {idleDays} дн.
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!draftFilters.first}
              onChange={(e) =>
                setDraftFilters({
                  ...draftFilters,
                  first: e.target.checked ? '1' : '',
                  missing: '',
                })
              }
            />
            Ещё не покупали
          </label>
          <button
            type="button"
            onClick={() => {
              setDraftFilters({})
              setDraftKinds([])
              setDraftLocalities([])
            }}
          >
            Сбросить фильтры
          </button>
          <button
            type="button"
            className="wide primary"
            onClick={() =>
              void task(async () => {
                const saved: SavedClientFilters = {
                  id: 'clients',
                  filters: draftFilters,
                  kinds: draftKinds,
                  localities: draftLocalities,
                }
                await db.clientFilters.put(saved)
                setFilters(saved.filters)
                setSelectedKinds(saved.kinds)
                setSelectedLocalities(saved.localities)
                more(36)
                toggle(false)
              }, 'Фильтры применены')
            }
          >
            Применить
          </button>
        </section>
      )}
      {showMap ? (
        <ClientMap clients={rows.map((row) => row.client)} onClose={() => toggleMap(false)} />
      ) : (
        <>
          {!q && !count && <VisitQueue rows={visits} />}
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
        </>
      )}
      {!rows.length && <Empty text="Клиенты не найдены" />}
    </div>
  )
}

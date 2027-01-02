import { useData } from '@/shared/db/useData'
import { db } from '@/shared/db/db'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { task } from '@/shared/lib/task'
import { posted } from '@/entities/orders/posted'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { outstanding } from '@/entities/orders/outstanding'
import { income } from '@/entities/metrics/income'
import { shortDate } from '@/shared/lib/shortDate'
import { Settings } from '@/types/Settings'
import { netRevenue } from '@/entities/metrics/netRevenue'
import { makePeriod } from '@/shared/lib/makePeriod'
export function Trip({ date }: { date: string }) {
  const { settings, orders, returns, clients, today, products } = useData()
  const trip = settings.trips?.[date] ?? { loaded: {}, expenses: [] }
  const actions = {
    save: (changes: Partial<typeof trip>) =>
      void task(
        async () =>
          db.transaction('rw', db.settings, async () => {
            const current = await db.settings.get('profile')
            const profile = current?.id === 'profile' ? current : settings
            if (JSON.stringify(profile.trips?.[date]) !== JSON.stringify(settings.trips?.[date]))
              throw Error('Рейс уже изменён. Повторите действие.')
            await db.settings.put(
              Settings.parse({
                ...profile,
                trips: { ...profile.trips, [date]: { ...trip, ...changes } },
              }),
            )
          }),
        'Рейс сохранён',
      ),
  }
  const shipped = orders.filter((o) => shipmentDay(o) === date)
  const left = orders.filter((o) => posted(o) && !shipmentDay(o) && o.date === date)
  const collected = orders.flatMap((o) => o.paymentChanges?.filter((p) => p.date === date) ?? [])
  const refunds = returns.filter((r) => r.date === date)
  const targets = new Map(orders.map((o) => [o.id, o]))
  const movements = returns.map((r) => {
    const linked = r.settlementOrderId ? targets.get(r.settlementOrderId) : undefined
    const actual =
      r.deliveredOn ??
      (r.deliveryMode === 'delivered' || !r.deliveryMode
        ? (r.deliveryDate ?? r.date)
        : linked
          ? shipmentDay(linked)
          : undefined)
    const plan = actual ?? linked?.date ?? r.deliveryDate
    return { r, actual, plan, lines: r.replacements ?? [] }
  })
  const manifest = new Map<
    string,
    { name: string; unit: string; shipped: number; left: number; back: number }
  >()
  for (const [group, list] of [
    ['shipped', shipped],
    ['left', left],
    ['shipped', movements.filter((m) => m.actual === date)],
    ['left', movements.filter((m) => m.plan === date && !m.actual)],
    ['back', movements.filter((m) => m.actual === date && m.r.restock !== false).map((m) => m.r)],
  ] as const)
    for (const o of list)
      for (const l of o.lines) {
        const row = manifest.get(l.productId) ?? {
          name: l.name,
          unit: l.unit,
          shipped: 0,
          left: 0,
          back: 0,
        }
        row[group] += l.qty
        manifest.set(l.productId, row)
      }
  for (const id of Object.keys(trip.loaded))
    if (!manifest.has(id))
      manifest.set(id, {
        name: products.find((p) => p.id === id)?.name ?? 'Удалённый товар',
        unit: '',
        shipped: 0,
        left: 0,
        back: 0,
      })
  const revenue = netRevenue(
    orders,
    returns,
    makePeriod('Сегодня', date),
    settings.deductReturns ?? false,
  ).revenue
  const costs = sum(trip.expenses.map((e) => e.amount))
  const { places } = {
    places: (list: typeof orders) => new Set(list.map((o) => o.clientId + '|' + o.buyer.address)).size,
  }
  const report = [
    'Точек в плане · ' + places(orders.filter((o) => posted(o) && o.date === date)),
    'Доставлено точек по факту · ' + places(shipped),
    'Ожидают · ' + places(left),
    'Продажи · ' + money(revenue),
    ...(['cash', 'transfer', 'bank', 'unknown'] as const).map(
      (k, i) =>
        ['Наличные', 'Переводы', 'Расчётный счёт', 'Способ не указан'][i] +
        ' · ' +
        money(
          sum(
            collected.map((p) =>
              k === 'unknown' ? (!p.split ? p.after - p.before : 0) : (p.split?.[k] ?? 0),
            ),
          ),
        ),
    ),
    'Долг по отгрузкам · ' + money(sum(shipped.map((o) => Math.max(0, outstanding(o, returns))))),
    'Возвраты · ' + money(sum(refunds.map((r) => r.total))),
    'Расходы · ' + money(costs),
    'Комиссия за вычетом расходов · ' + money(income(revenue, settings.commission) - costs),
  ].join('\n')
  return (
    <details className="panel">
      <summary>Рейс · загрузка, расходы и закрытие дня</summary>
      <div className="stack">
        <h3>{shortDate(date)} · Товар в машине</h3>
        {Array.from(manifest, ([id, r]) => {
          const target = r.shipped + r.left,
            qty = trip.loaded[id] ?? 0
          return (
            <div className="stack" key={id}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={qty >= target && target > 0}
                  disabled={!target}
                  onChange={(e) =>
                    actions.save({ loaded: { ...trip.loaded, [id]: e.target.checked ? target : 0 } })
                  }
                />
                {r.name} · план {target} {r.unit}
              </label>
              <small>
                Выдано {r.shipped} · Принято обратно {r.back} · Остаток {qty + r.back - r.shipped}
              </small>
              <label>
                Загружено
                <input
                  key={qty}
                  type="number"
                  min="0"
                  step="1"
                  defaultValue={qty}
                  onBlur={(e) => {
                    const n = e.target.valueAsNumber
                    if (Number.isInteger(n) && n >= 0 && n !== qty)
                      actions.save({ loaded: { ...trip.loaded, [id]: n } })
                  }}
                />
              </label>
            </div>
          )
        })}
        <small>
          Возвраты учитываются по дате передачи с отметкой возврата на склад. Отрицательный остаток
          означает нехватку или незаполненную загрузку.
        </small>
        <h3>Расходы рейса</h3>
        {trip.expenses.map((e) => (
          <div className="row spread" key={e.id}>
            <span>
              {e.label} · {money(e.amount)}
            </span>
            <button
              onClick={() => {
                if (confirm('Удалить расход?'))
                  actions.save({ expenses: trip.expenses.filter((x) => x.id !== e.id) })
              }}
            >
              Удалить
            </button>
          </div>
        ))}
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            actions.save({
              expenses: [
                ...trip.expenses,
                {
                  id: crypto.randomUUID(),
                  label: String(f.get('label')),
                  amount: Number(f.get('amount')),
                  clientId: String(f.get('client')) || undefined,
                },
              ],
            })
            e.currentTarget.reset()
          }}
        >
          <input name="label" placeholder="Топливо, упаковка…" required />
          <input name="amount" type="number" min=".01" step=".01" placeholder="Сумма, ₽" required />
          <select name="client" aria-label="Расход на точку">
            <option value="">Общий расход</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button>Добавить расход</button>
        </form>
        <h3>Итоги дня</h3>
        <div style={{ whiteSpace: 'pre-line', lineHeight: 1.9 }}>{report}</div>
        {trip.closed && (
          <details>
            <summary>Закрыто · {new Date(trip.closed.time).toLocaleString('ru-RU')}</summary>
            <p style={{ whiteSpace: 'pre-line' }}>{trip.closed.report}</p>
          </details>
        )}
        {date <= today && (
          <button
            className="primary"
            onClick={() => {
              if (
                confirm(
                  (left.length ? 'Есть недоставленные заявки. ' : '') +
                    'Зафиксировать итоги дня? Дальнейшие изменения будут видны в текущей сводке.',
                )
              )
                actions.save({ closed: { time: new Date().toISOString(), report } })
            }}
          >
            {trip.closed ? 'Обновить итоги дня' : 'Закрыть день'}
          </button>
        )}
      </div>
    </details>
  )
}

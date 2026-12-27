import { stockLabel } from '@/entities/catalog/stockLabel'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { snapshotLine } from '@/entities/orders/snapshotLine'
import { round } from '@/shared/lib/round'
import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { posted } from '@/entities/orders/posted'
import { remaining } from '@/entities/orders/remaining'
import { returnLine } from '@/entities/orders/returnLine'
import { saveReturn } from '@/features/returns/saveReturn'
import { toParty } from '@/shared/lib/toParty'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { sum } from '@/shared/lib/sum'
import { task } from '@/shared/lib/task'
import { PhotoField } from '@/shared/ui/PhotoField'
import { Empty } from '@/shared/ui/Empty'
export function ReturnEditor({ param }: { param?: string }) {
  const [resolution, resolve] = useState<NonNullable<ReturnRecord['resolution']>>('Возврат денег'),
    [discount, amount] = useState(''),
    [percent, mode] = useState(false),
    [exchange, swap] = useState(''),
    [units, count] = useState(1)
  const { clients, products, orders, returns, settings, today } = useData(),
    order = orders.find((o) => o.id === param)
  const [clientId, choose] = useState(order?.clientId ?? param ?? ''),
    [orderId, select] = useState(order?.id ?? ''),
    [qty, set] = useState<Record<string, number>>({}),
    [photo, picture] = useState('')
  const c = clients.find((c) => c.id === clientId)
  const available = orders.filter((o) => o.clientId === clientId && posted(o) && o.date <= today)
  const options = available
    .filter((o) => !orderId || o.id === orderId)
    .flatMap((o) =>
      o.lines.map((l) => ({
        o,
        l,
        key: o.id + '_' + l.productId,
        max: remaining(o.id, l, returns).qty,
      })),
    )
    .filter((x) => x.max > 0)
  const lines = options
    .filter((x) => qty[x.key] > 0 && Number.isInteger(qty[x.key]) && qty[x.key] <= x.max)
    .map((x) => returnLine(x.o.id, x.l, qty[x.key], returns))
  const total = sum(lines.map((l) => l.lineTotal))
  const selected = orders.find((o) => o.id === orderId)
  const replacement = products.find((p) => p.id === exchange)
  const credit =
    resolution === 'Скидка'
      ? round(percent ? (Number(discount) * (selected?.total ?? 0)) / 100 : Number(discount))
      : 0
  return (
    <form
      className="stack editor"
      onSubmit={(e) => {
        e.preventDefault()
        if (!c || !lines.length) return
        const data = new FormData(e.currentTarget),
          id = crypto.randomUUID()
        void task(
          () =>
            saveReturn({
              id,
              number: 'В-' + id.slice(0, 6).toUpperCase(),
              date: today,
              clientId,
              buyer: toParty(c),
              seller: settings,
              orderId: orderId || undefined,
              reason: String(data.get('reason')),
              comment: String(data.get('comment')),
              photo,
              lines,
              total,
              resolution,
              credit,
              replacements:
                resolution === 'Обмен' && replacement ? [snapshotLine(replacement, units)] : undefined,
            }),
          'Акт возврата сохранён',
          'returns/' + id,
        )
      }}
    >
      <section className="panel fields">
        <label>
          Клиент *
          <select
            required
            value={clientId}
            onChange={(e) => {
              choose(e.target.value)
              select('')
              set({})
            }}
          >
            <option value="">Выберите клиента</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Накладная
          <select
            required={resolution === 'Скидка'}
            value={orderId}
            onChange={(e) => {
              select(e.target.value)
              set({})
            }}
          >
            <option value="">Все покупки</option>
            {available.map((o) => (
              <option key={o.id} value={o.id}>
                № {o.number} · {shortDate(o.date)} · {money(o.total)}
              </option>
            ))}
          </select>
        </label>
      </section>
      <section className="panel stack">
        <h2>К возврату</h2>
        <div className="picker">
          {options.map(({ o, l, key, max }) => (
            <div className="item" key={key}>
              <div>
                <b>{l.name}</b>
                <small>
                  № {o.number} · {shortDate(o.date)} · доступно {max} {l.unit} · скидка {l.discount}%
                </small>
              </div>
              <input
                className="quantity"
                type="number"
                aria-label={'Вернуть ' + l.name}
                min="0"
                max={max}
                value={qty[key] || ''}
                placeholder="0"
                onChange={(e) => set({ ...qty, [key]: Number(e.target.value) })}
              />
            </div>
          ))}
          {!options.length && (
            <Empty text={c ? 'Нет доступных позиций на сегодня' : 'Выберите клиента'} />
          )}
        </div>
        <label>
          Способ урегулирования
          <select
            value={resolution}
            onChange={(e) => resolve(e.target.value as NonNullable<ReturnRecord['resolution']>)}
          >
            {['Возврат денег', 'Скидка', 'Обмен'].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        {resolution === 'Скидка' && (
          <div className="stack">
            <div className="fields">
              <label>
                Скидка на всю накладную
                <input
                  type="number"
                  step=".01"
                  min=".01"
                  required
                  max={percent ? 100 : selected?.total}
                  value={discount}
                  onChange={(e) => amount(e.target.value)}
                />
              </label>
              <label>
                Единица скидки
                <select value={percent ? '%' : '₽'} onChange={(e) => mode(e.target.value === '%')}>
                  <option>₽</option>
                  <option>%</option>
                </select>
              </label>
            </div>
            {selected ? (
              <b>
                Итог накладной {money(selected.total)} − {money(credit)} ={' '}
                {money(round(selected.total - credit))}
              </b>
            ) : (
              <b className="warning">Выберите одну накладную выше</b>
            )}
            <small>
              Из суммы заказа вычтется только скидка. Повторного списания стоимости товара не будет.
            </small>
          </div>
        )}
        {resolution === 'Обмен' && (
          <div className="fields">
            <label>
              Товар взамен
              <select required value={exchange} onChange={(e) => swap(e.target.value)}>
                <option value="">Выберите товар</option>
                {products
                  .filter((p) => p.active)
                  .map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name} · {stockLabel(p)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Количество взамен
              <input
                type="number"
                value={units || ''}
                onChange={(e) => count(Number(e.target.value))}
                required
                min="1"
                max={replacement?.stockMode === 'tracked' ? replacement.stock : undefined}
              />
            </label>
            <small>Обмен без доплаты. Итог накладной сохранится.</small>
          </div>
        )}
        <label>
          Причина возврата *<input name="reason" placeholder="Например, повреждение упаковки" required />
        </label>
        <label>
          Комментарий
          <textarea name="comment" />
        </label>
        <PhotoField value={photo} change={picture} />
        <div className="row spread wrap">
          <h2>Стоимость возврата {money(total)}</h2>
          <button className="primary" disabled={!lines.length}>
            Оформить возврат
          </button>
        </div>
      </section>
    </form>
  )
}

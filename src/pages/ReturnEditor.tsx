import { useState } from 'react'
import { useData } from '@/shared/db/useData'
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
import type { ReturnRecord } from '@/types/ReturnRecord'
import { round } from '@/shared/lib/round'
import { returnable } from '@/entities/orders/returnable'
import { linkedReturn } from '@/entities/orders/linkedReturn'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { Choice } from '@/shared/ui/Choice'
import { Minus, Plus, ChevronRight } from 'lucide-react'
import { clientTitle } from '@/entities/clients/clientTitle'
export function ReturnEditor({ param, edit }: { param?: string; edit?: boolean }) {
  const { clients, orders, returns, settings, today, products } = useData()
  const [previous] = useState(edit ? returns.find((r) => r.id === param) : undefined)
  const source = !edit ? orders.find((o) => o.id === param) : undefined
  const originals = [...new Set(previous?.lines.map((l) => l.sourceId))]
  const multi = originals.length > 1
  const [clientId, choose] = useState(previous?.clientId ?? source?.clientId ?? param ?? ''),
    [orderId, select] = useState(previous?.orderId ?? source?.id ?? originals[0] ?? '')
  const [resolution, resolve] = useState<NonNullable<ReturnRecord['resolution']>>(
      previous?.resolution ?? 'Возврат денег',
    ),
    [discount, amount] = useState(String(previous?.credit || '')),
    [percent, mode] = useState(false)
  const [qty, set] = useState<Record<string, number>>(() =>
      Object.fromEntries(
        (previous?.lines ?? []).map((l) => [JSON.stringify([l.sourceId, l.productId]), l.qty]),
      ),
    ),
    [photo, picture] = useState(previous?.photo ?? ''),
    [restock, receive] = useState(previous?.restock ?? true)
  if (edit && !previous) return <Empty text="Акт не найден" />
  const c = clients.find((c) => c.id === clientId),
    date = previous?.date ?? today
  const history = returns.filter((r) => r.id !== previous?.id)
  const available = orders.filter((o) => returnable(o, clientId, date))
  const selected = available.find((o) => o.id === orderId)
  const options = available
    .filter((o) => (multi ? originals.includes(o.id) : o.id === orderId))
    .flatMap((o) =>
      o.lines.map((l) => ({
        o,
        l,
        key: JSON.stringify([o.id, l.productId]),
        max: remaining(o.id, l, history).qty,
        other: previous?.lines.some((row) => row.sourceId === o.id && row.productId === l.productId)
          ? undefined
          : linkedReturn(history, o.id, l.productId),
      })),
    )
  const lines = options
    .filter((x) => !x.other && qty[x.key] > 0 && Number.isInteger(qty[x.key]) && qty[x.key] <= x.max)
    .map((x) => returnLine(x.o.id, x.l, qty[x.key], history))
  const restricted =
    c?.exchange === false ||
    lines.some((l) => products.find((p) => p.id === l.productId)?.exchange === false)
  const total = sum(lines.map((l) => l.lineTotal))
  const initial = sum([
    selected?.total ?? 0,
    previous?.resolution === 'Скидка' && previous.orderId === orderId ? (previous.credit ?? 0) : 0,
  ])
  const credit =
    resolution === 'Скидка' ? round(percent ? (Number(discount) * initial) / 100 : Number(discount)) : 0
  return (
    <form
      className="stack editor returnForm"
      onSubmit={(e) => {
        e.preventDefault()
        if (!c || !lines.length) return
        const data = new FormData(e.currentTarget),
          id = previous?.id ?? crypto.randomUUID()
        void task(
          () =>
            saveReturn(
              {
                id,
                number: previous?.number ?? 'В-' + id.slice(0, 6).toUpperCase(),
                date,
                clientId,
                buyer: previous?.buyer ?? toParty(c),
                seller: previous?.seller ?? settings,
                orderId: multi ? undefined : orderId,
                reason: String(data.get('reason') ?? ''),
                comment: String(data.get('comment')),
                photo,
                lines,
                total,
                resolution,
                credit,
                restock,
              },
              previous,
            ),
          previous ? 'Возврат обновлён' : 'Акт возврата сохранён',
          'returns/' + id,
        )
      }}
    >
      <section className="panel stack">
        <h2>Исходная продажа</h2>
        <div className="fields">
          <label>
            Клиент *
            <select
              required
              disabled={!!(source || previous)}
              value={clientId}
              onChange={(e) => {
                choose(e.target.value)
                select('')
                set({})
                amount('')
              }}
            >
              <option value="">Выберите клиента</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {clientTitle(c)}
                </option>
              ))}
            </select>
          </label>
          {multi ? (
            <div>Исходные накладные · {originals.length}</div>
          ) : (
            <label>
              Накладная *
              <select
                disabled={!!source || !!previous || !available.length}
                required
                value={orderId}
                onChange={(e) => {
                  select(e.target.value)
                  set({})
                  amount('')
                }}
              >
                <option value="">Выберите отгрузку</option>
                {available.map((o) => (
                  <option key={o.id} value={o.id}>
                    № {o.number} · {shortDate(shipmentDay(o)!)} · {money(o.total)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </section>
      <section className="panel stack">
        <h2>Товары к возврату</h2>
        <div className="returnRows">
          {options.map(({ l, key, max, other }) => (
            <div className="item refundLine" key={key}>
              <div className="grow">
                <b>{l.name}</b>
                <small>
                  {l.sku} · отгружено {l.qty} {l.unit} · {money(l.lineTotal)}
                </small>
                {other ? (
                  <a className="link" href={'#/returns/edit/' + other.id}>
                    Уже в акте № {other.number} · изменить <ChevronRight />
                  </a>
                ) : (
                  <small>
                    Доступно {max} {l.unit}
                    {l.discount ? ' · скидка ' + l.discount + '%' : ''}
                  </small>
                )}
              </div>
              {!other && (
                <div className="counter">
                  <button
                    type="button"
                    aria-label="Уменьшить возврат"
                    disabled={!qty[key]}
                    onClick={() => set({ ...qty, [key]: qty[key] - 1 })}
                  >
                    <Minus />
                  </button>
                  <input
                    className="quantity"
                    type="number"
                    inputMode="numeric"
                    aria-label={'Вернуть ' + l.name}
                    min="0"
                    max={max}
                    value={qty[key] || ''}
                    placeholder="0"
                    onChange={(e) => set({ ...qty, [key]: Number(e.target.value) })}
                  />
                  <button
                    type="button"
                    aria-label="Увеличить возврат"
                    disabled={qty[key] >= max}
                    onClick={() => set({ ...qty, [key]: (qty[key] || 0) + 1 })}
                  >
                    <Plus />
                  </button>
                </div>
              )}
            </div>
          ))}
          {!options.length && (
            <Empty
              text={
                !c
                  ? 'Выберите клиента'
                  : !available.length
                    ? 'У клиента ещё нет отгруженных заказов'
                    : 'Выберите накладную'
              }
            />
          )}
        </div>
        <div className="fields">
          <label>
            Способ урегулирования
            <select
              value={resolution}
              onChange={(e) => resolve(e.target.value as NonNullable<ReturnRecord['resolution']>)}
            >
              {['Возврат денег', 'Скидка', 'Обмен']
                .filter((v) => !multi || v !== 'Скидка')
                .map((r) => (
                  <option key={r} disabled={r === 'Обмен' && restricted}>
                    {r}
                  </option>
                ))}
            </select>
          </label>
          <Choice
            name="reason"
            label="Причина возврата *"
            required
            initial={previous?.reason}
            options={[
              'Брак',
              'Повреждение упаковки',
              'Истёк срок годности',
              'Пересорт',
              'Излишек',
              'Отказ клиента',
              'Ошибка в заявке',
            ]}
          />
        </div>
        {restricted && (
          <small className="warning">
            Для клиента или выбранного товара обмен отключён. Доступны скидка и возврат денег.
          </small>
        )}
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
                  max={percent ? 100 : initial}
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
            {selected && (
              <b>
                Итог накладной {money(initial)} − {money(credit)} = {money(round(initial - credit))}
              </b>
            )}
            <small>Из суммы заказа вычтется только скидка.</small>
          </div>
        )}
        {resolution === 'Обмен' && (
          <div className="notice">
            Обмен на тот же товар без доплаты.
            {lines.map((l) => (
              <div key={l.sourceId + '-' + l.productId}>
                <b>
                  {l.name} · {l.qty} {l.unit}
                </b>
              </div>
            ))}
          </div>
        )}
        <label className="check">
          <input type="checkbox" checked={restock} onChange={(e) => receive(e.target.checked)} />
          Вернуть пригодный товар на склад
        </label>
        <label>
          Комментарий
          <textarea name="comment" defaultValue={previous?.comment} />
        </label>
        {resolution !== 'Обмен' && (
          <small>
            Сначала уменьшится долг по исходной накладной и другим отгрузкам. Остаток зачтётся в
            следующей подтверждённой заявке. Отдельная выдача наличных не регистрируется.
          </small>
        )}
        <PhotoField value={photo} change={picture} />
        <div className="row spread wrap">
          <h2>Стоимость возврата {money(total)}</h2>
          <button className="primary" disabled={!lines.length || (resolution === 'Обмен' && restricted)}>
            {previous ? 'Сохранить изменения' : 'Оформить возврат'}
          </button>
        </div>
      </section>
    </form>
  )
}

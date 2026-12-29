import { previewCredit } from '@/entities/orders/previewCredit'
import { makeOrder } from './makeOrder'
import type { Order } from '@/types/Order'
import type { Cart } from '@/types/Cart'
import { useState, useEffect } from 'react'
import { useData } from '@/shared/db/useData'
import { Workspace } from '@/types/Workspace'
import { db } from '@/shared/db/db'
import { task } from '@/shared/lib/task'
import { Search } from '@/shared/ui/Search'
import { matches } from '@/shared/lib/matches'
import { repriceLine } from '@/entities/orders/repriceLine'
import { addProduct } from '@/features/orders/addProduct'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { submitCart } from '@/features/orders/submitCart'
import { Empty } from '@/shared/ui/Empty'
import { notify } from '@/shared/lib/notify'
import { CartLine } from '@/features/orders/CartLine'
import { PickerRow } from '@/features/orders/PickerRow'
import { OrderContext } from '@/features/orders/OrderContext'
import { paymentTerm } from '@/entities/orders/paymentTerm'
import { PaymentFields } from '@/shared/ui/PaymentFields'
import { minimumFor } from '@/entities/orders/minimumFor'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { posted } from '@/entities/orders/posted'
import { SelectFilter } from '@/shared/ui/SelectFilter'
import { RepeatFields } from './RepeatFields'
import { deliveryDates } from './deliveryDates'
import { matchesClient } from '@/entities/clients/matchesClient'
import { clientTitle } from '@/entities/clients/clientTitle'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'
export function CartEditor({ initial, previous: source }: { initial: Cart; previous?: Order }) {
  const { clients, products, settings, today, orders, returns } = useData()
  const [clientQuery, searchClient] = useState('')
  const [previous] = useState(source),
    [cart, set] = useState(initial),
    [q, search] = useState(''),
    [category, choose] = useState(''),
    [frequent, toggle] = useState(false),
    [end, until] = useState(''),
    [step, interval] = useState(1),
    [weekdays, work] = useState(false)
  const dates = end ? deliveryDates(cart.date, end, step, weekdays) : []
  const client = clients.find((c) => c.id === cart.clientId)
  const history = orders
    .filter((o) => o.clientId === cart.clientId && o.id !== previous?.id && shipmentDay(o))
    .sort((a, b) => shipmentDay(b)!.localeCompare(shipmentDay(a)!))
  const list = products.filter(
    (p) =>
      p.active &&
      (!category || p.category === category) &&
      (!frequent || history.some((o) => o.lines.some((l) => l.productId === p.id))) &&
      matches(q, p.name, p.sku, p.barcode, p.category),
  )
  const minimum = minimumFor(settings, client),
    total = sum([...cart.lines.map((l) => l.lineTotal), -(previous?.adjustment ?? 0)]),
    missing = sum([minimum, -total])
  const relevantReturns = returns.filter(
    (record) =>
      record.clientId === cart.clientId &&
      ((previous && record.settlementOrderId === previous.id) ||
        (!record.settlementOrderId &&
          (record.deliveryMode === 'nextOrder' || record.deliveryMode === 'standalone') &&
          record.date <= cart.date)),
  )
  const otherPendingReturns = previous
    ? []
    : returns.filter((record) => {
        if (
          record.clientId !== cart.clientId ||
          record.deliveredOn ||
          !record.settlementOrderId
        )
          return false
        const target = orders.find((order) => order.id === record.settlementOrderId)
        return !!target && posted(target) && !shipmentDay(target)
      })
  const visibleReturns = [
    ...relevantReturns,
    ...otherPendingReturns.filter(
      (record) => !relevantReturns.some((relevant) => relevant.id === record.id),
    ),
  ]
  const returnCredit = sum(
    relevantReturns.map((record) => returnSettlementAmount(record, { lines: cart.lines })),
  )
  const credit =
    client && cart.lines.length
      ? previewCredit(orders, {
          ...makeOrder(cart, client, settings, 'Подтверждён', previous),
          returnCredit,
        })
      : 0
  const saved = previous && posted(previous)
  const locked = previous && returns.some((r) => r.lines.some((l) => l.sourceId === previous.id))
  const date = (previous && shipmentDay(previous)) || cart.date
  useEffect(() => {
    const valid = Workspace.safeParse({ ...cart, id: 'workspace' })
    if (!previous && valid.success)
      void db.settings.put(valid.data).catch(() => notify('Не удалось сохранить черновик', true))
  }, [cart, previous])
  return (
    <form
      className="stack orderForm"
      onSubmit={(e) => {
        e.preventDefault()
        const draft = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'draft'
        if (end && dates.length < 2) return notify('Выберите минимум две даты', true)
        if (end && !confirm('Создать заявки на ' + dates.length + ' дат для ' + client?.name + '?'))
          return
        void task(
          () => submitCart(cart, client, settings, draft, previous, dates),
          draft ? 'Черновик сохранён' : 'Заказ и накладная сохранены',
        )
      }}
    >
      {(!settings.company || !settings.agent) && (
        <a className="notice" href="#/profile">
          Заполнить реквизиты для накладных →
        </a>
      )}
      <section className="panel fields">
        {clients.length > 30 && !(previous && (shipmentDay(previous) || previous.paid)) && (
          <div className="wide">
            <Search
              value={clientQuery}
              change={searchClient}
              placeholder="Найти клиента по названию, адресу, телефону или рейсу"
            />
          </div>
        )}
        <label>
          Клиент *
          <select
            value={cart.clientId}
            disabled={!!(previous && (shipmentDay(previous) || previous.paid))}
            required
            onChange={(e) => {
              const c = clients.find((c) => c.id === e.target.value)
              toggle(false)
              set({
                ...cart,
                clientId: e.target.value,
                days: c?.days ?? 0,
                term: paymentTerm(c),
              })
            }}
          >
            <option value="">Выберите клиента</option>
            {clients
              .filter((c) => c.id === cart.clientId || matchesClient(clientQuery, c))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {clientTitle(c)}
                </option>
              ))}
          </select>
        </label>
        <label>
          Плановая дата доставки *
          <input
            disabled={!!(previous && shipmentDay(previous))}
            aria-label="Дата заявки"
            type="date"
            required
            value={cart.date}
            onChange={(e) => set({ ...cart, date: e.target.value })}
          />
        </label>
        <PaymentFields
          value={paymentTerm(cart)}
          days={cart.days}
          change={(term, days) => set({ ...cart, term, days })}
        />
        <label>
          Скидка, %
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={cart.discount || ''}
            disabled={locked}
            placeholder="0"
            inputMode="decimal"
            onChange={(e) => {
              const discount = Number(e.target.value)
              set({ ...cart, discount, lines: cart.lines.map((l) => repriceLine(l, l.qty, discount)) })
            }}
          />
        </label>
        {!clients.length && (
          <a href="#/clients/new" className="link">
            Добавить первого клиента
          </a>
        )}
        {!previous && (
          <RepeatFields
            start={cart.date}
            end={end}
            until={until}
            step={step}
            interval={interval}
            weekdays={weekdays}
            work={work}
          />
        )}
        {client && <OrderContext client={client} />}
      </section>
      <div className="columns">
        <section className="panel stack">
          <div className="row spread">
            <h2>Подбор товаров</h2>
            <small>{list.length} поз.</small>
          </div>
          <Search value={q} change={search} placeholder="Название, артикул, штрихкод" />
          <div className="row selectors">
            <SelectFilter
              label="Все категории"
              values={products.map((p) => p.category)}
              value={category}
              change={choose}
            />
            {!!history.length && (
              <button type="button" className={frequent ? 'tint' : ''} onClick={() => toggle(!frequent)}>
                Покупали
              </button>
            )}
          </div>
          <div className="picker">
            {list.map((p) => (
              <PickerRow
                key={p.id}
                product={p}
                date={date}
                history={history}
                qty={cart.lines.find((l) => l.productId === p.id)?.qty ?? 0}
                available={
                  p.stock + (saved ? (previous.lines.find((l) => l.productId === p.id)?.qty ?? 0) : 0)
                }
                add={() => set({ ...cart, lines: addProduct(cart.lines, p, cart.discount) })}
              />
            ))}
            {!list.length && <Empty text="Товары не найдены" />}
            {!products.length && (
              <a className="link" href="#/catalog/new">
                Добавить товар
              </a>
            )}
          </div>
        </section>
        <section className="panel stack basketLines">
          <div className="row spread">
            <h2>В заказе · {cart.lines.length}</h2>
            {!!cart.lines.length && (
              <button
                type="button"
                className="link danger"
                onClick={() => {
                  if (confirm('Очистить состав?')) set({ ...cart, lines: [] })
                }}
              >
                Очистить
              </button>
            )}
          </div>
          {cart.lines.map((l) => {
            const p = products.find((x) => x.id === l.productId)
            return (
              <CartLine
                line={l}
                key={l.productId}
                limit={
                  p?.stockMode === 'tracked'
                    ? p.stock +
                      (saved ? (previous.lines.find((x) => x.productId === l.productId)?.qty ?? 0) : 0)
                    : undefined
                }
                update={(qty) =>
                  set({
                    ...cart,
                    lines: cart.lines.map((i) => (i === l ? repriceLine(i, qty, cart.discount) : i)),
                  })
                }
                remove={() => set({ ...cart, lines: cart.lines.filter((i) => i !== l) })}
              />
            )
          })}
          {!cart.lines.length && <Empty text="Выберите товары из каталога" />}
          <label>
            Комментарий
            <textarea value={cart.comment} onChange={(e) => set({ ...cart, comment: e.target.value })} />
          </label>
          {!!previous?.adjustment && <small>Скидка по возврату −{money(previous.adjustment)}</small>}
          <div className="row spread">
            <h2>Итого</h2>
            <h2>{money(total)}</h2>
          </div>
          {(visibleReturns.length > 0 || returnCredit > 0 || credit > 0) && (
            <div className="notice">
              <b>{visibleReturns.length ? 'Возвраты клиента' : 'Зачёт и возвраты'}</b>
              {visibleReturns.map((record) => {
                const resolution = record.resolution ?? 'Возврат денег'
                const target = orders.find((order) => order.id === record.settlementOrderId)
                const label =
                  resolution === 'Возврат денег'
                    ? 'Возврат $'
                    : resolution === 'Обмен'
                      ? 'Обмен'
                      : 'Скидка %'
                const assignment =
                  target && previous && target.id === previous.id
                    ? 'Учтён в этой накладной'
                    : target
                      ? 'Прикреплён к накладной № ' + target.number
                      : 'Будет учтён в этой поставке'
                return (
                  <small key={record.id}>
                    {label} · {record.lines.map((line) => line.qty + ' ' + line.unit).join(', ')} ·
                    {' Акт № ' + record.number} · {assignment}
                  </small>
                )
              })}
              {returnCredit > 0 && (
                <div className="row spread wrap">
                  Зачёт по актам <b>−{money(returnCredit)}</b>
                </div>
              )}
              {credit > 0 && (
                <div className="row spread wrap">
                  Перенос переплаты <b>−{money(credit)}</b>
                </div>
              )}
              <div className="row spread wrap">
                К оплате{' '}
                <b>{money(Math.max(0, sum([total, -returnCredit, -credit, -(previous?.paid ?? 0)])))}</b>
              </div>
              <small>Каждый акт будет учтён в этой накладной только один раз.</small>
            </div>
          )}
          {minimum > 0 && (
            <div className={'minNote ' + (missing > 0 ? 'warn' : '')}>
              <small>Минимум {money(minimum)}</small>
              <b>{missing > 0 ? 'Ещё ' + money(missing) : 'Минимум набран'}</b>
            </div>
          )}
          {cart.date < today && <small>Вы выбрали прошедшую дату.</small>}
          <div className="formActions">
            {!saved && <button value="draft">В черновики</button>}
            <button disabled={missing > 0 || !cart.lines.length} className="primary" value="confirm">
              {saved ? 'Сохранить изменения' : 'Подтвердить заказ'}
            </button>
          </div>
        </section>
      </div>
    </form>
  )
}

import { approveLinkedClientReturns } from '@/features/returns/approveLinkedClientReturns'
import { useLiveQuery } from 'dexie-react-hooks'
import { getDevice } from '@/shared/db/getDevice'
import { editable } from '@/entities/orders/editable'
import { outstanding } from '@/entities/orders/outstanding'
import { mergeCart } from './mergeCart'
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
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'
import { DeliveryDateField } from './DeliveryDateField'
import { PendingReturns } from '@/features/returns/PendingReturns'
import { ClientPicker } from './ClientPicker'
import { shiftDate } from '@/shared/lib/shiftDate'
export function CartEditor({ initial, previous: source }: { initial: Cart; previous?: Order }) {
  const { clients, products, settings, today, orders, returns } = useData()
  const [previous] = useState(source),
    [cart, set] = useState(initial),
    [q, search] = useState(''),
    [category, choose] = useState(''),
    [frequent, toggle] = useState(false),
    [end, until] = useState(''),
    [step, interval] = useState(1),
    [weekdays, work] = useState(false)
  const dates = end ? deliveryDates(cart.date, end, step, weekdays) : []
  const device = useLiveQuery(getDevice, [])
  const client = clients.find((c) => c.id === cart.clientId)
  const duplicates =
    !previous && client
      ? orders.filter(
          (o) => o.clientId === client.id && posted(o) && !shipmentDay(o) && o.date === cart.date,
        )
      : []
  const debt = client
    ? sum(
        orders
          .filter((o) => o.clientId === client.id && shipmentDay(o))
          .map((o) => Math.max(0, outstanding(o, returns))),
      )
    : 0
  const history = orders
    .filter((o) => o.clientId === cart.clientId && o.id !== previous?.id && shipmentDay(o))
    .sort((a, b) => shipmentDay(b)!.localeCompare(shipmentDay(a)!))
  const list = products.filter(
    (p) =>
      (p.active || cart.lines.some((line) => line.productId === p.id)) &&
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
        if (record.clientId !== cart.clientId || record.deliveredOn || !record.settlementOrderId)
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
        if (!client) return notify('Выберите клиента', true)
        if (end && dates.length < 2) return notify('Выберите минимум две даты', true)
        if (end && !confirm('Создать заявки на ' + dates.length + ' дат для ' + client?.name + '?'))
          return
        void task(async () => {
          await submitCart(cart, client, settings, draft, previous, dates, step, end, weekdays)
          if (!draft && previous?.status === 'Черновик') {
            try {
              await approveLinkedClientReturns(previous.id)
            } catch (error) {
              return notify(
                'Заказ подтверждён. Проверьте возвраты клиента. ' +
                  (error instanceof Error ? error.message : ''),
                true,
              )
            }
          }
          notify(draft ? 'Черновик сохранён' : 'Заказ и накладная сохранены')
        })
      }}
    >
      {(!settings.company || !settings.agent) && (
        <a className="notice" href="#/profile">
          Заполнить реквизиты для накладных →
        </a>
      )}
      <section className="panel fields orderSetup">
        <h2 className="wide">Параметры заявки</h2>
        {client?.creditLimit !== undefined && (
          <small className={debt >= client.creditLimit ? 'warning' : ''}>
            Долг {money(debt)} · Лимит {money(client.creditLimit)}{' '}
            {debt >= client.creditLimit ? '· Достигнут' : ''}
          </small>
        )}
        {duplicates.map((o) => (
          <div key={o.id} className="wide notice">
            <a href={'#/orders/' + o.id}>
              На эту дату уже есть заявка № {o.number} · {o.buyer.address}
            </a>
            {!end &&
              editable(o) &&
              !o.paid &&
              !o.repeat &&
              !o.includedReturnIds?.length &&
              o.buyer.address === client?.address &&
              o.discount === cart.discount && (
                <button
                  type="button"
                  disabled={!cart.lines.length}
                  onClick={() => {
                    if (
                      confirm(
                        'Добавить текущую корзину в заявку № ' + o.number + ' и сложить количества?',
                      )
                    )
                      void task(() => mergeCart(cart, o), 'Заявки объединены', 'orders/' + o.id)
                  }}
                >
                  Объединить с корзиной
                </button>
              )}
          </div>
        ))}
        <ClientPicker
          clients={clients}
          value={cart.clientId}
          disabled={
            !!(
              previous &&
              (shipmentDay(previous) ||
                previous.paid ||
                previous.comment === 'Заявка отправлена клиентом через личный кабинет')
            )
          }
          change={(selectedClient) => {
            toggle(false)
            set({
              ...cart,
              discount: selectedClient?.personalDiscount ?? 0,
              lines: cart.lines.map((l) => repriceLine(l, l.qty, selectedClient?.personalDiscount ?? 0)),
              clientId: selectedClient?.id ?? '',
              days: selectedClient?.days ?? 0,
              term: paymentTerm(selectedClient),
            })
          }}
        />
        {client && (import.meta.env.DEV || device?.portalKey) && <PendingReturns clientId={client.id} />}
        <div className="deliveryScheduleRow wide">
          <DeliveryDateField
            value={cart.date}
            disabled={!!(previous && shipmentDay(previous))}
            change={(date) => {
              set({ ...cart, date })
              if (end && end < shiftDate(date, step)) until(shiftDate(date, step))
            }}
          />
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
        </div>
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
        {client && <OrderContext client={client} />}
      </section>
      <div className="columns orderColumns">
        <section className="panel stack productPickerPanel">
          <div className="row spread productPickerHeading">
            <h2>Подбор товаров</h2>
            <small>{list.length} доступно</small>
          </div>
          <div className="productPickerTools">
            <Search value={q} change={search} placeholder="Название, артикул или штрихкод" />
            <div className="row selectors">
              <SelectFilter
                label="Все категории"
                values={products.map((p) => p.category)}
                value={category}
                change={choose}
              />
              {!!history.length && (
                <button
                  type="button"
                  className={frequent ? 'tint' : ''}
                  onClick={() => toggle(!frequent)}
                >
                  Покупали
                </button>
              )}
            </div>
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
                changeQty={(qty) => {
                  const existing = cart.lines.find((line) => line.productId === p.id)
                  if (!existing) {
                    if (qty > 0) set({ ...cart, lines: addProduct(cart.lines, p, cart.discount) })
                    return
                  }
                  set({
                    ...cart,
                    lines:
                      qty > 0
                        ? cart.lines.map((line) =>
                            line === existing ? repriceLine(line, qty, cart.discount) : line,
                          )
                        : cart.lines.filter((line) => line !== existing),
                  })
                }}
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
        <section className="panel stack orderSummaryPanel">
          <div className="row spread basketHeading">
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
          <div className="row spread orderSummaryTotal">
            <span>Сумма заявки</span>
            <strong>{money(total)}</strong>
          </div>
          {minimum > 0 && (
            <div className={'minNote ' + (missing > 0 ? 'warn' : '')}>
              <small>Минимум {money(minimum)}</small>
              <b>{missing > 0 ? 'Ещё ' + money(missing) : 'Минимум набран'}</b>
            </div>
          )}
          {!cart.lines.length && <small>Выберите товары из каталога</small>}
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
            </div>
          )}
          <div className="formActions">
            {!saved && <button value="draft">В черновики</button>}
            <button disabled={missing > 0 || !cart.lines.length} className="primary" value="confirm">
              {saved ? 'Сохранить изменения' : 'Подтвердить заказ'}
            </button>
          </div>
          <details className="orderExtras">
            <summary>Комментарий, скидки и зачёты</summary>
            <label>
              Комментарий
              <textarea
                value={cart.comment}
                onChange={(e) => set({ ...cart, comment: e.target.value })}
              />
            </label>
            {!!previous?.adjustment && <small>Скидка по возврату −{money(previous.adjustment)}</small>}
            {cart.date < today && <small>Вы выбрали прошедшую дату.</small>}
          </details>
        </section>
      </div>
    </form>
  )
}

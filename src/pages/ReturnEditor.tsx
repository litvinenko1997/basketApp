import { useEffect, useState } from 'react'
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
import { returnEligibility } from '@/entities/orders/returnEligibility'
import { linkedReturn } from '@/entities/orders/linkedReturn'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { Choice } from '@/shared/ui/Choice'
import { Minus, Plus, ChevronRight } from 'lucide-react'
import { clientTitle } from '@/entities/clients/clientTitle'
import { matchesClient } from '@/entities/clients/matchesClient'
import { posted } from '@/entities/orders/posted'
import { SearchablePicker } from '@/shared/ui/SearchablePicker'
import type { Order } from '@/types/Order'
import { notify } from '@/shared/lib/notify'
import { requestClientReturnInbox } from '@/features/clients/requestClientReturnInbox'
import type { ClientReturnRequest } from '@/types/ClientReturnRequest'
export function ReturnEditor({
  param,
  delivery,
  edit,
}: {
  param?: string
  delivery?: string
  edit?: boolean
}) {
  const { clients, orders, returns, settings, today, products } = useData()
  const clientRequestId =
    new URLSearchParams(location.hash.split('?')[1] ?? '').get('clientReturn') ?? ''
  const [clientRequest, setClientRequest] = useState<ClientReturnRequest>()
  const [requestLoading, setRequestLoading] = useState(!!clientRequestId)
  const [requestError, setRequestError] = useState('')
  const [previous] = useState(edit ? returns.find((r) => r.id === param) : undefined)
  const source = !edit ? orders.find((o) => o.id === param) : undefined
  const currentDeliveryOrder = delivery
    ? orders.find((o) => o.id === delivery && posted(o) && !shipmentDay(o))
    : undefined
  const previousSettlementOrder = previous?.settlementOrderId
    ? orders.find((o) => o.id === previous.settlementOrderId && posted(o))
    : undefined
  const deliveryOrder = currentDeliveryOrder
    ? currentDeliveryOrder
    : previous
      ? orders.find((o) => o.includedReturnIds?.includes(previous.id) && posted(o))
      : undefined
  const originals = [...new Set(previous?.lines.map((l) => l.sourceId))]
  const multi = originals.length > 1
  const [clientId, choose] = useState(previous?.clientId ?? source?.clientId ?? param ?? ''),
    [orderId, select] = useState(previous?.orderId ?? source?.id ?? originals[0] ?? '')
  const [settlementOrderId, setSettlementOrderId] = useState(
    currentDeliveryOrder?.id ?? previousSettlementOrder?.id ?? '',
  )
  const [resolution, resolve] = useState<NonNullable<ReturnRecord['resolution']>>(
      previous?.resolution ?? 'Возврат денег',
    ),
    [discount, amount] = useState(String(previous?.discountRate ?? previous?.credit ?? '')),
    [percent, mode] = useState(previous?.discountRate !== undefined)
  const [deliveryMode, chooseDeliveryMode] = useState<NonNullable<ReturnRecord['deliveryMode']>>(
      previous?.deliveryMode ?? (deliveryOrder ? 'nextOrder' : previous ? 'delivered' : 'nextOrder'),
    ),
    [deliveryDate, scheduleDelivery] = useState(previous?.deliveryDate ?? today)
  const [qty, set] = useState<Record<string, number>>(() =>
      Object.fromEntries(
        (previous?.lines ?? []).map((l) => [JSON.stringify([l.sourceId, l.productId]), l.qty]),
      ),
    ),
    [photo, picture] = useState(previous?.photo ?? ''),
    [restock, receive] = useState(previous?.restock ?? true),
    [comment, setComment] = useState(previous?.comment ?? '')
  useEffect(() => {
    if (!clientRequestId) return
    let active = true
    void requestClientReturnInbox()
      .then((requests) => {
        const request = requests.find((item) => item.id === clientRequestId)
        if (!request || request.status !== 'pending')
          throw Error('Заявка на возврат не найдена или уже обработана')
        if (!active) return
        setClientRequest(request)
        choose(request.clientId)
        select(request.orderId)
        const linked = orders.find(
          (o) => o.id === request.linkedOrderId && o.clientId === request.clientId,
        )
        setSettlementOrderId(
          linked && posted(linked) && !shipmentDay(linked) && linked.date >= today ? linked.id : '',
        )
        set(
          Object.fromEntries(
            request.items.map((item) => [JSON.stringify([request.orderId, item.productId]), item.qty]),
          ),
        )
        resolve(request.resolution)
        setComment(request.comment)
      })
      .catch((error: unknown) => {
        if (active)
          setRequestError(
            error instanceof Error ? error.message : 'Не удалось загрузить заявку на возврат',
          )
      })
      .finally(() => {
        if (active) setRequestLoading(false)
      })
    return () => {
      active = false
    }
  }, [clientRequestId])
  if (edit && !previous) return <Empty text="Акт не найден" />
  const c = clients.find((c) => c.id === clientId),
    date = previous?.date ?? today
  const history = returns.filter((r) => r.id !== previous?.id)
  const available = orders.filter(
    (o) =>
      returnable(o, clientId, date) && o.lines.some((line) => remaining(o.id, line, history).qty > 0),
  )
  const hasShippedOrder = orders.some((o) => {
    const shipped = shipmentDay(o)
    return o.clientId === clientId && !!shipped && shipped <= date
  })
  const settlementTargets = orders
    .filter(
      (o) =>
        o.clientId === clientId &&
        o.date >= date &&
        posted(o) &&
        (!shipmentDay(o) || o.id === previous?.settlementOrderId),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.created.localeCompare(b.created))
  const settlementTarget =
    orders.find((o) => o.id === settlementOrderId) ??
    settlementTargets.find((o) => o.id === settlementOrderId)
  const selected = available.find((o) => o.id === orderId)
  const options = available
    .filter((o) => (multi ? originals.includes(o.id) : o.id === orderId))
    .flatMap((o) =>
      o.lines.map((l) => ({
        o,
        l,
        key: JSON.stringify([o.id, l.productId]),
        product: products.find((product) => product.id === l.productId),
        eligibility: returnEligibility(l, shipmentDay(o)!, date),
        max: remaining(o.id, l, history).qty,
        other:
          remaining(o.id, l, history).qty > 0 ? undefined : linkedReturn(history, o.id, l.productId),
      })),
    )
  const lines = options
    .filter(
      (x) =>
        (resolution !== 'Обмен' || x.eligibility.eligible) &&
        !x.other &&
        qty[x.key] > 0 &&
        Number.isInteger(qty[x.key]) &&
        qty[x.key] <= x.max &&
        (resolution !== 'Обмен' || (c?.exchange !== false && x.product?.exchange !== false)),
    )
    .map((x) => returnLine(x.o.id, x.l, qty[x.key], history))
  const restricted =
    c?.exchange === false || options.some((x) => qty[x.key] > 0 && x.product?.exchange === false)
  const total = sum(lines.map((l) => l.lineTotal))
  const initial = settlementTarget
    ? sum(settlementTarget.lines.map((l) => l.lineTotal))
    : (selected?.total ?? 0)
  const credit =
    resolution === 'Скидка'
      ? round(percent ? (settlementTarget ? (Number(discount) * initial) / 100 : 0) : Number(discount))
      : 0
  if (requestLoading) return <div className="loading">Загружаем заявку на возврат…</div>
  if (clientRequestId && !clientRequest)
    return (
      <section className="panel stack" role="alert">
        <p>{requestError || 'Заявка на возврат недоступна.'}</p>
        <a className="btn" href="#/returns">
          К возвратам
        </a>
      </section>
    )
  return (
    <form
      className="stack editor returnForm"
      onSubmit={(e) => {
        e.preventDefault()
        if (!c) return notify('Выберите клиента', true)
        if (!multi && !selected) return notify('Выберите накладную', true)
        if (!lines.length) return notify('Выберите товары к возврату', true)
        if (
          resolution === 'Скидка' &&
          (!Number.isFinite(Number(discount)) ||
            Number(discount) <= 0 ||
            (percent && Number(discount) > 100))
        )
          return notify('Укажите сумму или процент скидки', true)
        const data = new FormData(e.currentTarget),
          id = previous?.id ?? (clientRequestId || crypto.randomUUID()),
          approvedAt = new Date(),
          attachToFutureOrder =
            !!clientRequest &&
            !clientRequest.linkedOrderId &&
            deliveryMode === 'nextOrder' &&
            approvedAt.getUTCHours() >= 15
        void task(
          async () => {
            if (clientRequest) {
              const latest = (await requestClientReturnInbox()).find((r) => r.id === clientRequest.id)
              if (
                !latest ||
                latest.status !== 'pending' ||
                latest.linkedOrderId !== clientRequest.linkedOrderId
              )
                throw Error('Заявка на возврат уже изменена. Откройте её заново.')
            }
            await saveReturn(
              {
                id,
                number: previous?.number ?? 'В-' + id.slice(0, 6).toUpperCase(),
                date,
                clientId,
                buyer: previous?.buyer ?? toParty(c),
                seller: previous?.seller ?? settings,
                orderId: multi ? undefined : orderId,
                ...(!attachToFutureOrder && settlementOrderId ? { settlementOrderId } : {}),
                deliveryMode: attachToFutureOrder ? 'nextOrder' : deliveryMode,
                ...(attachToFutureOrder
                  ? { attachAfterCreatedAt: approvedAt.toISOString() }
                  : previous?.attachAfterCreatedAt
                    ? { attachAfterCreatedAt: previous.attachAfterCreatedAt }
                    : {}),
                ...(deliveryMode === 'standalone' ? { deliveryDate } : {}),
                ...(deliveryMode === 'delivered' ? { deliveredOn: previous?.deliveredOn ?? today } : {}),
                reason: String(data.get('reason') ?? ''),
                comment,
                photo,
                lines,
                total,
                resolution,
                credit,
                ...(percent && resolution === 'Скидка' ? { discountRate: Number(discount) } : {}),
                restock,
              },
              previous,
            )
          },
          previous ? 'Возврат обновлён' : 'Акт возврата сохранён',
          'returns/' + id,
        )
      }}
    >
      <section className="panel stack">
        <h2>Исходная продажа</h2>
        {clientRequest && (
          <div className="notice">
            Заявка от клиента · {clientRequest.reason} · {clientRequest.resolution}. Проверьте позиции и
            оформите акт возврата.
            {!clientRequest.linkedOrderId &&
              deliveryMode === 'nextOrder' &&
              new Date().getUTCHours() >= 15 && (
                <> Одобрение после 18:00 МСК — возврат прикрепится только к следующей новой заявке.</>
              )}
          </div>
        )}
        <div className="fields">
          <SearchablePicker
            label="Клиент *"
            options={clients}
            value={clientId}
            disabled={!!(source || previous || currentDeliveryOrder)}
            emptyOptionLabel="Выберите клиента"
            searchPlaceholder="Название, торговая точка, адрес или телефон"
            searchLabel="Поиск клиента"
            emptyMessage="Клиенты не найдены"
            getId={(client) => client.id}
            getOptionLabel={clientTitle}
            getOptionDetails={(client) =>
              [
                client.outlet !== client.name ? client.outlet : '',
                client.address || client.locality,
                client.phone,
              ]
                .filter(Boolean)
                .join(' · ')
            }
            matchesOption={matchesClient}
            change={(client) => {
              choose(client?.id ?? '')
              select('')
              setSettlementOrderId('')
              set({})
              amount('')
            }}
          />
          {multi ? (
            <div>Исходные накладные · {originals.length}</div>
          ) : (
            <SearchablePicker<Order>
              label="Накладная *"
              options={available}
              value={orderId}
              disabled={!!source || !!previous || !available.length}
              emptyOptionLabel="Выберите отгрузку"
              searchPlaceholder="Номер, дата или сумма накладной"
              searchLabel="Поиск накладной"
              emptyMessage="Отгрузки не найдены"
              getId={(order) => order.id}
              getOptionLabel={(order) => '№ ' + order.number}
              getOptionDetails={(order) => shortDate(shipmentDay(order)!) + ' · ' + money(order.total)}
              getSelectedLabel={(order) =>
                '№ ' + order.number + ' · ' + shortDate(shipmentDay(order)!) + ' · ' + money(order.total)
              }
              change={(order) => {
                select(order?.id ?? '')
                set({})
                amount('')
              }}
            />
          )}
        </div>
      </section>
      <section className="panel stack">
        <h2>Доставка и зачёт возврата</h2>
        {deliveryOrder ? (
          <div className="notice">
            {currentDeliveryOrder
              ? 'Возврат добавляется при доставке по текущей заявке № '
              : 'Возврат доставляется вместе с заявкой № '}
            {deliveryOrder.number}
            {currentDeliveryOrder ? '. Сумма акта будет учтена в этой накладной.' : '.'}
          </div>
        ) : null}
        {!currentDeliveryOrder && (
          <>
            <label>
              Как доставить возвращённый товар?
              <select
                value={deliveryMode}
                onChange={(e) =>
                  chooseDeliveryMode(e.target.value as NonNullable<ReturnRecord['deliveryMode']>)
                }
              >
                <option value="nextOrder">С ближайшей подтверждённой заявкой</option>
                <option value="standalone">Отдельной доставкой без товарного заказа</option>
                {previous && <option value="delivered">Уже доставлен</option>}
              </select>
            </label>
            {deliveryMode === 'standalone' && (
              <label>
                Дата отдельной доставки *
                <input
                  type="date"
                  required
                  min={date}
                  value={deliveryDate}
                  onChange={(e) => scheduleDelivery(e.target.value)}
                />
              </label>
            )}
            {deliveryMode === 'nextOrder' && (
              <small>
                Акт автоматически прикрепится к ближайшей подтверждённой заявке этого клиента. Сумма
                зачёта рассчитывается отдельно и автоматически.
              </small>
            )}
            {deliveryMode === 'delivered' && (
              <small>
                Возвращённый товар уже доставлен. Акт не попадёт в будущие доставки, а зачёт будет
                отнесён к выбранной или ближайшей накладной.
              </small>
            )}
          </>
        )}
        {!currentDeliveryOrder && (
          <>
            <SearchablePicker<Order>
              label="Накладная для зачёта"
              disabled={
                !!clientRequest &&
                !clientRequest.linkedOrderId &&
                deliveryMode === 'nextOrder' &&
                new Date().getUTCHours() >= 15
              }
              options={settlementTargets}
              value={settlementOrderId}
              emptyOptionLabel="Автоматически к ближайшей подтверждённой заявке"
              searchPlaceholder="Номер, дата или сумма накладной"
              searchLabel="Поиск накладной для зачёта"
              emptyMessage="Подходящие накладные не найдены"
              getId={(order) => order.id}
              getOptionLabel={(order) => '№ ' + order.number}
              getOptionDetails={(order) =>
                shortDate(order.date) + ' · ' + money(sum(order.lines.map((line) => line.lineTotal)))
              }
              getSelectedLabel={(order) =>
                '№ ' +
                order.number +
                ' · ' +
                shortDate(order.date) +
                ' · ' +
                money(sum(order.lines.map((line) => line.lineTotal)))
              }
              change={(order) => setSettlementOrderId(order?.id ?? '')}
            />
            <small>
              Если возврат обнаружен при доставке, выберите текущую заявку: акт будет вычтен из неё один
              раз.
            </small>
          </>
        )}
      </section>
      <section className="panel stack">
        <h2>Товары к возврату</h2>
        <div className="returnRows">
          {options.map(({ l, key, max, other, eligibility, product }) => {
            const exchangeBlockedForLine =
              resolution === 'Обмен' && (c?.exchange === false || product?.exchange === false)
            return (
              <div className="item refundLine" key={key}>
                <div className="grow">
                  <b>{l.name}</b>
                  <small>
                    {[l.sku, 'отгружено ' + l.qty + ' ' + l.unit, money(l.lineTotal)]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                  {resolution === 'Обмен' && !eligibility.eligible ? (
                    <small>
                      Доступно для возврата с{' '}
                      {eligibility.availableDate ? shortDate(eligibility.availableDate) : ''}
                    </small>
                  ) : other ? (
                    <a className="link" href={'#/returns/edit/' + other.id}>
                      Уже в акте № {other.number} · изменить <ChevronRight />
                    </a>
                  ) : (
                    <small>
                      Доступно {max} {l.unit}
                      {l.discount ? ' · скидка ' + l.discount + '%' : ''}
                    </small>
                  )}
                  {exchangeBlockedForLine && (
                    <small className="warning">
                      {c?.exchange === false
                        ? 'Обмен для этого клиента отключён.'
                        : 'Обмен этого товара отключён.'}
                    </small>
                  )}
                </div>
                {!other &&
                  (resolution !== 'Обмен' || eligibility.eligible) &&
                  !exchangeBlockedForLine && (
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
            )
          })}
          {!options.length && (
            <Empty
              text={
                !c
                  ? 'Выберите клиента'
                  : !available.length
                    ? hasShippedOrder
                      ? 'Срок хранения товаров в отгрузках ещё не истёк'
                      : 'У клиента ещё нет отгруженных заказов'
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
            key={clientRequest?.id ?? 'return-reason'}
            initial={previous?.reason ?? clientRequest?.reason}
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
                Скидка, сумма или процент
                <input
                  type="number"
                  step=".01"
                  min=".01"
                  required
                  max={percent ? 100 : undefined}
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
            {settlementTarget && (
              <b>
                Накладная № {settlementTarget.number}: {money(initial)} − {money(credit)} ={' '}
                {money(round(initial - credit))}
              </b>
            )}
            {!settlementTarget && percent && (
              <small>Процент будет рассчитан от суммы накладной, к которой прикрепится акт.</small>
            )}
            <small>
              Сумма в ₽ остаётся фиксированной; процент рассчитывается от выбранной накладной.
            </small>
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
          <textarea
            name="comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
          />
        </label>
        {resolution !== 'Обмен' && (
          <small>
            Стоимость акта будет учтена один раз в выбранной или ближайшей подтверждённой накладной.
            Отдельная выдача наличных не регистрируется.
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

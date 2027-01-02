import { orderAmount } from '@/entities/orders/orderAmount'
import { Negotiation } from '@/features/orders/Negotiation'
import { Journal } from '@/features/removal/Journal'
import { RemoveButton } from '@/features/removal/RemoveButton'
import { OrderTimeline } from '@/entities/orders/OrderTimeline'
import { PaymentHistory } from '@/entities/orders/PaymentHistory'
import { useData } from '@/shared/db/useData'
import { shortDate } from '@/shared/lib/shortDate'
import { money } from '@/shared/lib/money'
import { Empty } from '@/shared/ui/Empty'
import { Tag } from '@/shared/ui/Tag'
import { LineList } from '@/entities/orders/LineList'
import { PdfActions } from '@/features/pdf/PdfActions'
import { task } from '@/shared/lib/task'
import { saveOrder } from '@/features/orders/saveOrder'
import { approveLinkedClientReturns } from '@/features/returns/approveLinkedClientReturns'
import { notify } from '@/shared/lib/notify'
import { posted } from '@/entities/orders/posted'
import { outstanding } from '@/entities/orders/outstanding'
import { SettlementAction } from '@/features/orders/SettlementAction'
import { CreditList } from '@/entities/orders/CreditList'

import { Ban, Undo2, Edit3, Copy, LockKeyhole, ChevronRight, Check, Trash2 } from 'lucide-react'

import { repeatOrder } from '@/features/orders/repeatOrder'
import { editable } from '@/entities/orders/editable'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { paymentLabel } from '@/entities/orders/paymentLabel'
import { dueDate } from '@/entities/orders/dueDate'
import { ClientActions } from '@/entities/clients/ClientActions'
import { remaining } from '@/entities/orders/remaining'
import { returnable } from '@/entities/orders/returnable'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'
import { InvoiceMessage } from '@/features/orders/InvoiceMessage'
import { CourierTrackingAction } from '@/features/orders/CourierTrackingAction'
import { useState } from 'react'
import { Modal } from '@/shared/ui/Modal'
import { Choice } from '@/shared/ui/Choice'
import { cancellationReasons } from '@/entities/orders/cancellationReasons'
import { removeRecord } from '@/features/removal/removeRecord'
export function OrderDetails({ id }: { id: string }) {
  const [cancellationOpen, setCancellationOpen] = useState(false)
  const { clients, orders, products, returns, today } = useData(),
    o = orders.find((v) => v.id === id)
  if (!o) return <Empty text="Заявка не найдена" />
  const due = outstanding(o, returns),
    shipped = shipmentDay(o),
    canEdit = editable(o, today)
  const records = returns.filter(
      (r) => r.lines.some((l) => l.sourceId === id) && !o.includedReturnIds?.includes(r.id),
    ),
    includedReturns = returns.filter(
      (r) => r.settlementOrderId === id || o.includedReturnIds?.includes(r.id),
    ),
    client = clients.find((c) => c.id === o.clientId)
  const available = o.lines.some((line) => remaining(id, line, returns).qty > 0)
  const canAddOnDelivery =
    posted(o) &&
    !shipped &&
    orders.some(
      (order) =>
        order.clientId === o.clientId &&
        returnable(order, o.clientId, today) &&
        order.lines.some((line) => remaining(order.id, line, returns).qty > 0),
    )
  return (
    <div className="editor stack orderSheet">
      <section className="panel stack docCard orderSummaryCard">
        <div className="row spread wrap orderDetailHeading">
          <div>
            <small>Заявка № {o.number}</small>
            <h2>
              <a href={'#/clients/' + o.clientId}>
                {o.buyer.name} <ChevronRight size={16} />
              </a>
            </h2>
          </div>
          <div className="row wrap smallGap">
            <Tag value={o.status} />
            {canEdit && (
              <a
                href={'#/orders/edit/' + id}
                className="icon"
                aria-label="Изменить заявку"
                title="Изменить заявку"
              >
                <Edit3 />
              </a>
            )}
          </div>
        </div>
        <div className="row spread orderDetailAddress">
          <p>
            {o.buyer.outlet && o.buyer.outlet !== o.buyer.name ? o.buyer.outlet + ' · ' : ''}
            {o.buyer.address}
          </p>
          {client && <ClientActions client={client} order={false} />}
        </div>
        {o.status === 'Отменён' && o.cancellationReason && (
          <p className="warning">Причина отмены · {o.cancellationReason}</p>
        )}
        <div className="orderMetaPanel">
          <OrderTimeline order={o} />
          <dl className="orderPaymentMeta">
            <div>
              <dt>Оплата</dt>
              <dd>
                {paymentLabel(o)}
                {o.days > 0 && shipped ? ' · до ' + shortDate(dueDate(o)) : ''}
              </dd>
            </div>
          </dl>
        </div>
        {!canEdit && o.status !== 'Отменён' && (
          <small>
            <LockKeyhole size={14} /> Изменение состава доступно только в день создания.
          </small>
        )}
        <div className="docActions orderDetailActions">
          <InvoiceMessage order={o} client={client} />
          {o.status === 'Черновик' && (
            <button
              type="button"
              className="icon primary"
              title="Подтвердить заявку"
              aria-label="Подтвердить заявку"
              onClick={() =>
                void task(async () => {
                  await saveOrder({ ...o, status: 'Подтверждён' }, o, 'confirm')
                  try {
                    await approveLinkedClientReturns(o.id)
                    notify('Заказ подтверждён')
                  } catch (error) {
                    notify(
                      'Заявка подтверждена, но связанный возврат не обработан: ' +
                        (error instanceof Error ? error.message : 'неизвестная ошибка'),
                      true,
                    )
                  }
                })
              }
            >
              <Check />
            </button>
          )}
          {posted(o) && <SettlementAction order={o} iconOnly />}
          {o.status === 'Подтверждён' && <CourierTrackingAction order={o} />}
          {shipped && available && (
            <a
              className="icon"
              href={'#/returns/new/' + id}
              aria-label="Оформить возврат"
              title="Оформить возврат"
            >
              <Undo2 />
            </a>
          )}
          {canAddOnDelivery && (
            <a
              className="icon"
              href={'#/returns/new/' + o.clientId + '/' + o.id}
              aria-label="Добавить возврат к этой поставке"
              title="Добавить возврат к этой поставке"
            >
              <Undo2 />
            </a>
          )}
          {posted(o) && (
            <button
              className="icon"
              title="Повторить заказ"
              aria-label="Повторить заказ"
              onClick={() => void task(() => repeatOrder(o))}
            >
              <Copy />
            </button>
          )}
          {!shipped && !o.paid && o.status !== 'Отменён' && (
            <button
              className="icon danger"
              title="Отменить заказ"
              aria-label="Отменить заказ"
              onClick={() => setCancellationOpen(true)}
            >
              <Ban />
            </button>
          )}
          {!o.invoiceDeleted && (
            <button
              type="button"
              className="icon danger"
              title="Удалить накладную"
              aria-label={'Удалить накладную № ' + o.number}
              onClick={() => {
                if (
                  confirm(
                    'Удалить накладную № ' +
                      o.number +
                      ' вместе с заказом, оплатами, связанными актами возврата и сводными документами у вас и у клиента? Долги, статистика и склад будут пересчитаны. Восстановление из корзины доступно 30 дней.',
                  )
                )
                  void task(() => removeRecord({ kind: 'order', id: o.id }))
              }}
            >
              <Trash2 />
            </button>
          )}
        </div>
      </section>
      <section className="panel stack docCard">
        <div className="row spread">
          <h2>Состав заказа</h2>
          <small>{o.lines.length} поз.</small>
        </div>
        <LineList lines={o.lines} products={products} />
        {o.proof && (
          <details>
            <summary>Фото передачи товара</summary>
            <img src={o.proof} alt="Фото передачи товара" style={{ maxWidth: '100%' }} />
          </details>
        )}
        {o.comment && <p>{o.comment}</p>}
        {o.note && <p>Комментарий клиента · {o.note}</p>}
        {!!o.adjustment && (
          <div className="row spread">
            <span>Скидка по возврату</span>
            <b>−{money(o.adjustment)}</b>
          </div>
        )}
        {!!o.returnCredit && (
          <div className="row spread">
            <span>Зачёт возвратов по актам</span>
            <b>−{money(o.returnCredit)}</b>
          </div>
        )}
        <div className="row spread">
          <h2>Итого с учётом возвратов</h2>
          <h2>{money(orderAmount(o))}</h2>
        </div>
        {records.map((r) => (
          <a key={r.id} className="item" href={'#/returns/' + r.id}>
            <span>
              {r.resolution ?? 'Возврат денег'} · Акт № {r.number}
            </span>
            <ChevronRight size={16} />
          </a>
        ))}
        {!!includedReturns.length && (
          <div className="stack">
            <h3>Возвраты, учтённые в накладной</h3>
            {includedReturns.map((r) => (
              <a key={r.id} className="item" href={'#/returns/' + r.id}>
                <span>
                  {r.resolution ?? 'Возврат денег'} ·{' '}
                  {r.lines.map((line) => line.qty + ' ' + line.unit).join(', ')} · −
                  {money(returnSettlementAmount(r, o))} · Акт № {r.number} · {shortDate(r.date)}
                </span>
                <ChevronRight size={16} />
              </a>
            ))}
          </div>
        )}
        {shipped && !available && (
          <small>По всем позициям уже есть возвраты. Для исправления откройте нужный акт выше.</small>
        )}
        {!o.invoiceDeleted && (
          <PdfActions
            key={
              o.status +
              o.paid +
              o.total +
              (o.refunded ?? 0) +
              JSON.stringify(o.transfers) +
              JSON.stringify(o.includedReturnIds)
            }
            id={id}
          />
        )}
      </section>
      {posted(o) && (
        <section className="panel stack">
          <h2>Оплата</h2>
          {!!o.refunded && (
            <small>
              Денежный возврат {money(o.refunded)} · после возврата {money(o.total - o.refunded)}
            </small>
          )}
          <div className="row spread wrap">
            <span>Получено {money(o.paid)}</span>
            <b>
              {due < 0 ? 'Переплата ' : 'К оплате '}
              {money(Math.abs(due))}
            </b>
          </div>
          <CreditList order={o} />
          <PaymentHistory order={o} />
        </section>
      )}
      {client?.portalLogin && <Negotiation order={o} />}
      <Journal subject={o.id} />
      <details className="panel">
        <summary>Удаление заказа целиком</summary>
        <div className="row spread">
          <small>Удалить заказ вместе с оплатами, возвратами и накладной</small>
          <RemoveButton kind="order" id={id} />
        </div>
      </details>
      {cancellationOpen && (
        <Modal title="Отменить заявку" close={() => setCancellationOpen(false)}>
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault()
              const reason = String(
                new FormData(event.currentTarget).get('cancellationReason') ?? '',
              ).trim()
              if (!reason) return
              setCancellationOpen(false)
              void task(
                () => saveOrder({ ...o, status: 'Отменён', cancellationReason: reason }, o, 'cancel'),
                'Заявка отменена',
              )
            }}
          >
            <small>Складской резерв будет снят.</small>
            <Choice
              name="cancellationReason"
              label="Причина отмены *"
              required
              options={[...cancellationReasons]}
            />
            <button className="danger" type="submit">
              Отменить заявку
            </button>
          </form>
        </Modal>
      )}
    </div>
  )
}

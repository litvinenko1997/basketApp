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
import { posted } from '@/entities/orders/posted'
import { outstanding } from '@/entities/orders/outstanding'
import { SettlementAction } from '@/features/orders/SettlementAction'
import { CreditList } from '@/entities/orders/CreditList'

import { Ban, Undo2, Edit3, Copy, LockKeyhole, ChevronRight } from 'lucide-react'

import { repeatOrder } from '@/features/orders/repeatOrder'
import { editable } from '@/entities/orders/editable'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { paymentLabel } from '@/entities/orders/paymentLabel'
import { dueDate } from '@/entities/orders/dueDate'
import { ClientActions } from '@/entities/clients/ClientActions'
import { linkedReturn } from '@/entities/orders/linkedReturn'
import { InvoiceMessage } from '@/features/orders/InvoiceMessage'
import { RemoveButton } from '@/features/removal/RemoveButton'
export function OrderDetails({ id }: { id: string }) {
  const { clients, orders, returns, today } = useData(),
    o = orders.find((v) => v.id === id)
  if (!o) return <Empty text="Заявка не найдена" />
  const due = outstanding(o, returns),
    shipped = shipmentDay(o),
    canEdit = editable(o, today)
  const records = returns.filter((r) => r.lines.some((l) => l.sourceId === id)),
    client = clients.find((c) => c.id === o.clientId)
  const available = o.lines.some((l) => !linkedReturn(returns, id, l.productId))
  return (
    <div className="editor stack">
      <section className="panel stack docCard">
        <div className="row spread wrap">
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
        <div className="row spread">
          <p>
            {o.buyer.outlet} · {o.buyer.address}
          </p>
          {client && <ClientActions client={client} order={false} />}
        </div>
        <OrderTimeline order={o} />
        <dl className="facts horizontal">
          <div>
            <dt>Условия оплаты</dt>
            <dd>
              {paymentLabel(o)}
              {o.days > 0 && shipped ? ' · до ' + shortDate(dueDate(o)) : ''}
            </dd>
          </div>
        </dl>
        {!canEdit && o.status !== 'Отменён' && (
          <small>
            <LockKeyhole size={14} /> Изменение состава доступно только в день создания.
          </small>
        )}
        <div className="docActions">
          <InvoiceMessage order={o} client={client} />
          <RemoveButton kind="order" id={id} />
          {o.status === 'Черновик' && (
            <button
              className="primary"
              onClick={() =>
                void task(
                  () => saveOrder({ ...o, status: 'Подтверждён' }, o, 'confirm'),
                  'Заказ подтверждён',
                )
              }
            >
              Подтвердить
            </button>
          )}
          {posted(o) && <SettlementAction order={o} />}
          {shipped && available && (
            <a className="btn" href={'#/returns/new/' + id}>
              <Undo2 />
              Оформить возврат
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
          {canEdit && !shipped && !o.paid && (
            <button
              className="icon danger"
              title="Отменить заказ"
              aria-label="Отменить заказ"
              onClick={() => {
                if (confirm('Отменить заказ? Складской резерв будет снят.'))
                  void task(() => saveOrder({ ...o, status: 'Отменён' }, o, 'cancel'), 'Заказ отменён')
              }}
            >
              <Ban />
            </button>
          )}
        </div>
      </section>
      <section className="panel stack docCard">
        <div className="row spread">
          <h2>Состав заказа</h2>
          <small>{o.lines.length} поз.</small>
        </div>
        <LineList lines={o.lines} />
        {o.comment && <p>{o.comment}</p>}
        {!!o.adjustment && (
          <div className="row spread">
            <span>Скидка по возврату</span>
            <b>−{money(o.adjustment)}</b>
          </div>
        )}
        <div className="row spread">
          <h2>Итого</h2>
          <h2>{money(o.total)}</h2>
        </div>
        {records.map((r) => (
          <a key={r.id} className="item" href={'#/returns/' + r.id}>
            <span>
              {r.resolution ?? 'Возврат денег'} · Акт № {r.number}
            </span>
            <ChevronRight size={16} />
          </a>
        ))}
        {shipped && !available && (
          <small>По всем позициям уже есть возвраты. Для исправления откройте нужный акт выше.</small>
        )}
        <PdfActions
          key={o.status + o.paid + o.total + (o.refunded ?? 0) + JSON.stringify(o.transfers)}
          id={id}
        />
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
    </div>
  )
}

import { useData } from '@/shared/db/useData'
import { shortDate } from '@/shared/lib/shortDate'
import { shiftDate } from '@/shared/lib/shiftDate'
import { money } from '@/shared/lib/money'
import { Empty } from '@/shared/ui/Empty'
import { Tag } from '@/shared/ui/Tag'
import { LineList } from '@/entities/orders/LineList'
import { PdfActions } from '@/features/pdf/PdfActions'
import { task } from '@/shared/lib/task'
import { saveOrder } from '@/features/orders/saveOrder'
import { posted } from '@/entities/orders/posted'
import { outstanding } from '@/entities/orders/outstanding'
import { markPaid } from '@/features/orders/markPaid'
import { sum } from '@/shared/lib/sum'
import { Truck, Undo2, Edit3 } from 'lucide-react'
export function OrderDetails({ id }: { id: string }) {
  const { orders, returns, today, products } = useData(),
    o = orders.find((v) => v.id === id)
  if (!o) return <Empty text="Заявка не найдена" />
  const due = outstanding(o, returns),
    paid = sum([o.paid, due])
  const expired = o.lines.some((l) => {
    const p = products.find((p) => p.id === l.productId)
    return p?.expires && p.expires < today
  })
  return (
    <div className="editor stack">
      <section className="panel stack">
        <div className="row spread wrap">
          <h2>
            № {o.number} · {shortDate(o.date)}
          </h2>
          <Tag value={o.status} />
        </div>
        <div>
          <a className="link" href={'#/clients/' + o.clientId}>
            {o.buyer.name}
          </a>
          <p>
            {o.buyer.outlet} · {o.buyer.address}
          </p>
          <small>
            {o.days
              ? 'Отсрочка ' + o.days + ' дн. · до ' + shortDate(shiftDate(o.date, o.days))
              : 'Предоплата'}
          </small>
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
        {returns
          .filter((r) => r.lines.some((l) => l.sourceId === id))
          .map((r) => (
            <a key={r.id} className="link" href={'#/returns/' + r.id}>
              {r.resolution ?? 'Возврат денег'} · Акт № {r.number}
            </a>
          ))}
        <PdfActions key={o.status + o.paid + o.total + (o.refunded ?? 0)} id={id} />
        <div className="row wrap">
          {o.status === 'Черновик' && (
            <>
              <a className="btn" href={'#/orders/edit/' + id}>
                <Edit3 />
                Изменить
              </a>
              <button
                className="primary"
                onClick={() =>
                  void task(() => saveOrder({ ...o, status: 'Подтверждён' }, o), 'Заказ подтверждён')
                }
              >
                Подтвердить
              </button>
            </>
          )}
          {o.status === 'Подтверждён' && (
            <button
              className="primary"
              disabled={expired}
              onClick={() =>
                void task(
                  () => saveOrder({ ...o, status: 'Отгружен' }, o),
                  'Отгружено. Накладная обновлена.',
                )
              }
            >
              <Truck />
              Отгрузить
            </button>
          )}
          {expired && o.status === 'Подтверждён' && (
            <small className="danger">У товара истёк срок годности</small>
          )}
          {posted(o) && (
            <a className="btn" href={'#/returns/new/' + id}>
              <Undo2 />
              Оформить возврат
            </a>
          )}
          {o.status !== 'Отменён' && !o.paid && (
            <button
              className="danger"
              onClick={() => {
                if (confirm('Отменить заказ?'))
                  void task(() => saveOrder({ ...o, status: 'Отменён' }, o), 'Заказ отменён')
              }}
            >
              Отменить заказ
            </button>
          )}
        </div>
      </section>
      {posted(o) && (
        <section className="panel stack">
          <h2>Оплата</h2>
          {!!o.refunded && (
            <small>
              Денежный возврат {money(o.refunded)} · после возврата {money(paid)}
            </small>
          )}
          <div className="row spread">
            <span>Получено {money(o.paid)}</span>
            <b>
              {due < 0 ? 'Переплата ' : 'К оплате '}
              {money(Math.abs(due))}
            </b>
          </div>
          <form
            key={o.paid}
            className="row end wrap"
            onSubmit={(e) => {
              e.preventDefault()
              const amount = Number(new FormData(e.currentTarget).get('paid'))
              void task(() => markPaid(o, amount), 'Оплата сохранена')
            }}
          >
            <label className="grow">
              Всего получено, ₽
              <input
                type="number"
                required
                min="0"
                max={paid}
                step="0.01"
                name="paid"
                defaultValue={o.paid}
              />
            </label>
            <button>Сохранить оплату</button>
            {due > 0 && (
              <button
                type="button"
                className="primary"
                onClick={() => void task(() => markPaid(o, paid), 'Оплата учтена')}
              >
                Оплачено полностью
              </button>
            )}
          </form>
        </section>
      )}
    </div>
  )
}

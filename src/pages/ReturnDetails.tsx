import { CreditList } from '@/entities/orders/CreditList'
import { balance } from '@/entities/orders/balance'
import { useData } from '@/shared/db/useData'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { LineList } from '@/entities/orders/LineList'
import { Empty } from '@/shared/ui/Empty'
import { PdfActions } from '@/features/pdf/PdfActions'
import { ZoomImage } from '@/shared/ui/ZoomImage'
import { Edit3, ChevronRight } from 'lucide-react'
import { RemoveButton } from '@/features/removal/RemoveButton'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'
export function ReturnDetails({ id }: { id: string }) {
  const { returns, orders, products } = useData(),
    r = returns.find((v) => v.id === id)
  if (!r) return <Empty text="Возврат не найден" />
  return (
    <div className="editor stack">
      <section className="panel stack docCard returnSummaryCard">
        <div className="row spread wrap returnDetailHeading">
          <div>
            <small>
              Акт № {r.number} · {shortDate(r.date)}
            </small>
            <h2>
              <a href={'#/clients/' + r.clientId}>
                {r.buyer.name} <ChevronRight size={16} />
              </a>
            </h2>
          </div>
          <a className="icon" title="Изменить" aria-label="Изменить" href={'#/returns/edit/' + r.id}>
            <Edit3 />
          </a>
        </div>
        <small className="returnDetailAddress">
          {r.buyer.outlet} · {r.buyer.address}
        </small>
        <dl className="facts horizontal">
          <div>
            <dt>Решение</dt>
            <dd>
              {r.resolution ?? 'Возврат денег'}{' '}
              {r.discountRate !== undefined ? r.discountRate + '%' : r.credit ? money(r.credit) : ''}
            </dd>
          </div>
          <div>
            <dt>Причина</dt>
            <dd>{r.reason}</dd>
          </div>
          <div>
            <dt>Приём на склад</dt>
            <dd>{r.restock === false ? 'Без пополнения' : 'По режиму учёта'}</dd>
          </div>
        </dl>
        {!r.settlementOrderId && r.deliveryMode && r.resolution !== 'Обмен' && (
          <div className="notice">
            <b>
              К зачёту{' '}
              {r.discountRate !== undefined
                ? r.discountRate + '%'
                : money(r.resolution === 'Скидка' ? (r.credit ?? 0) : r.total)}
            </b>
            <p>
              Сумма будет учтена в ближайшей подходящей подтверждённой накладной. Сумма исходного заказа
              не меняется.
            </p>
          </div>
        )}
        <div className="returnRelatedLinks">
          {[...new Set(r.lines.map((l) => l.sourceId))].map((order) => (
            <a className="link" key={order} href={'#/orders/' + order}>
              Исходный заказ № {orders.find((o) => o.id === order)?.number}
              <ChevronRight />
            </a>
          ))}
          {r.settlementOrderId &&
            (() => {
              const order = orders.find((o) => o.id === r.settlementOrderId)
              return order ? (
                <a className="link" href={'#/orders/' + order.id}>
                  Зачтено по накладной № {order.number} · {money(returnSettlementAmount(r, order))}
                  <ChevronRight />
                </a>
              ) : null
            })()}
        </div>
        {r.resolution !== 'Обмен' &&
          orders
            .filter((o) => r.lines.some((l) => l.sourceId === o.id))
            .map((o) => (
              <div className="notice stack" key={o.id}>
                <div className="row spread wrap">
                  <span>По накладной № {o.number}</span>
                  <b>
                    {balance(o) < 0 ? 'К зачёту ' : balance(o) > 0 ? 'Долг ' : 'Закрыто '}
                    {money(Math.abs(balance(o)))}
                  </b>
                </div>
                <CreditList order={o} />
                {balance(o) < 0 && (
                  <small>Остаток будет зачтён при подтверждении следующей заявки.</small>
                )}
              </div>
            ))}
        {r.comment && <p>{r.comment}</p>}
        {r.photo && <ZoomImage className="facade" alt="Фото возврата" src={r.photo} />}
      </section>
      <section className="panel stack docCard returnItemsCard">
        <div className="row spread">
          <h2>Возвращено</h2>
          <h2>{money(r.total)}</h2>
        </div>
        <LineList lines={r.lines} products={products} />
        {r.replacements && (
          <>
            <h3>Выдано взамен</h3>
            <LineList lines={r.replacements} products={products} />
          </>
        )}
        <div className="returnDetailActions">
          <PdfActions id={id} />
          <RemoveButton kind="return" id={id} />
        </div>
      </section>
    </div>
  )
}

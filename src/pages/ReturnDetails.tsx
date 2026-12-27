import { useData } from '@/shared/db/useData'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { LineList } from '@/entities/orders/LineList'
import { Empty } from '@/shared/ui/Empty'
import { PdfActions } from '@/features/pdf/PdfActions'
import { ZoomImage } from '@/shared/ui/ZoomImage'
import { Edit3, ChevronRight } from 'lucide-react'
export function ReturnDetails({ id }: { id: string }) {
  const { returns, orders } = useData(),
    r = returns.find((v) => v.id === id)
  if (!r) return <Empty text="Возврат не найден" />
  return (
    <div className="editor stack">
      <section className="panel stack docCard">
        <div className="row spread wrap">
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
        <dl className="facts horizontal">
          <div>
            <dt>Решение</dt>
            <dd>
              {r.resolution ?? 'Возврат денег'} {r.credit ? money(r.credit) : ''}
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
        {[...new Set(r.lines.map((l) => l.sourceId))].map((order) => (
          <a className="link" key={order} href={'#/orders/' + order}>
            Исходный заказ № {orders.find((o) => o.id === order)?.number}
            <ChevronRight />
          </a>
        ))}
        {r.comment && <p>{r.comment}</p>}
        {r.photo && <ZoomImage className="facade" alt="Фото возврата" src={r.photo} />}
      </section>
      <section className="panel stack docCard">
        <div className="row spread">
          <h2>Возвращено</h2>
          <h2>{money(r.total)}</h2>
        </div>
        <LineList lines={r.lines} />
        {r.replacements && (
          <>
            <h3>Выдано взамен</h3>
            <LineList lines={r.replacements} />
          </>
        )}
        <PdfActions id={id} />
      </section>
    </div>
  )
}

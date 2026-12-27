import { useData } from '@/shared/db/useData'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { LineList } from '@/entities/orders/LineList'
import { Empty } from '@/shared/ui/Empty'
import { PdfActions } from '@/features/pdf/PdfActions'
export function ReturnDetails({ id }: { id: string }) {
  const { returns, orders } = useData(),
    r = returns.find((v) => v.id === id)
  if (!r) return <Empty text="Возврат не найден" />
  return (
    <section className="panel editor stack">
      <div className="row spread wrap">
        <h2>
          Акт № {r.number} · {shortDate(r.date)}
        </h2>
        <b>{money(r.total)}</b>
      </div>
      <a href={'#/clients/' + r.clientId} className="link">
        {r.buyer.name}
      </a>
      <LineList lines={r.lines} />
      <div className="row wrap">
        {[...new Set(r.lines.map((l) => l.sourceId))].map((order) => (
          <a className="link" key={order} href={'#/orders/' + order}>
            Заказ № {orders.find((o) => o.id === order)?.number}
          </a>
        ))}
      </div>
      <h3>
        {r.resolution ?? 'Возврат денег'} {r.credit ? money(r.credit) : ''}
      </h3>
      {r.replacements && (
        <>
          <b>Выдано взамен</b>
          <LineList lines={r.replacements} />
        </>
      )}
      <b>{r.reason}</b>
      {r.comment && <p>{r.comment}</p>}
      {r.photo && <img className="facade" alt="Фото возврата" src={r.photo} />}
      <PdfActions id={id} />
    </section>
  )
}

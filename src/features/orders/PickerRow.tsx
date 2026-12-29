import type { Product } from '@/types/Product'
import type { Order } from '@/types/Order'
import { stockLabel } from '@/entities/catalog/stockLabel'
import { ProductPeek } from '@/entities/catalog/ProductPeek'
import { Plus } from 'lucide-react'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export function PickerRow({
  product: p,
  qty,
  available,
  add,
  date,
  history,
}: {
  product: Product
  qty: number
  available: number
  add: () => void
  date: string
  history: Order[]
}) {
  const latest = history.find((o) => o.lines.some((l) => l.productId === p.id))
  const last = latest?.lines.find((l) => l.productId === p.id)
  const issue =
    p.expires && p.expires < date
      ? 'Истекает до поставки'
      : p.produced && p.produced > date
        ? 'Ещё не произведён'
        : p.stockMode === 'tracked' && qty + p.pack > available
          ? 'Мало товара'
          : ''
  return (
    <div className="pickRow">
      <ProductPeek
        product={p}
        subtitle={[p.sku, money(p.price) + ' / ' + p.unit].filter(Boolean).join(' · ')}
      />
      <button
        type="button"
        className="icon tint"
        title={'Добавить ' + p.pack + ' ' + p.unit}
        aria-label={'Добавить ' + p.name}
        disabled={!!issue}
        onClick={add}
      >
        <Plus />
      </button>
      <div className="wide pickMeta">
        <span>
          По {p.pack} {p.unit} · {stockLabel(p)}
        </span>
        {qty > 0 && <b>В заказе {qty}</b>}
        {issue && <b className="danger">{issue}</b>}
      </div>
      {last && latest && (
        <small className="wide lastBuy">
          Брали {shortDate(shipmentDay(latest)!, false)} · {last.qty} {last.unit} по{' '}
          {money(last.priceAtOrder)}
        </small>
      )}
    </div>
  )
}

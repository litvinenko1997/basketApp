import type { Product } from '@/types/Product'
import type { Order } from '@/types/Order'
import { ProductCard } from '@/entities/catalog/ProductCard'
import { Minus, Plus } from 'lucide-react'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { shipmentDay } from '@/entities/orders/shipmentDay'

export function PickerRow({
  product: p,
  qty,
  available,
  changeQty,
  date,
  history,
}: {
  product: Product
  qty: number
  available: number
  changeQty: (qty: number) => void
  date: string
  history: Order[]
}) {
  const latest = history.find((o) => o.lines.some((l) => l.productId === p.id))
  const last = latest?.lines.find((l) => l.productId === p.id)
  const issue =
    !p.active
      ? 'Товар в архиве'
      : p.expires && p.expires < date
        ? 'Истекает до поставки'
        : p.produced && p.produced > date
          ? 'Ещё не произведён'
          : p.stockMode === 'tracked' && qty + p.pack > available
            ? 'Мало товара'
            : ''
  return (
    <ProductCard product={p}>
      <div className="stack grow orderProductActions">
        <div className="row spread">
          <strong>
            {money(p.price)} <small>/ {p.unit}</small>
          </strong>
          {qty > 0 ? (
            <div className="counter">
              <button
                type="button"
                aria-label={'Уменьшить ' + p.name}
                onClick={() => changeQty(Math.max(0, qty - p.pack))}
              >
                <Minus />
              </button>
              <input
                type="number"
                min="0"
                step={p.pack}
                inputMode="numeric"
                aria-label={'Количество ' + p.name}
                value={qty}
                onChange={(event) => {
                  const next = Number(event.target.value)
                  if (
                    Number.isInteger(next) &&
                    next >= 0 &&
                    next % p.pack === 0 &&
                    (!issue || next <= qty) &&
                    (p.stockMode !== 'tracked' || next <= available)
                  )
                    changeQty(next)
                }}
              />
              <button
                type="button"
                aria-label={'Увеличить ' + p.name}
                disabled={!!issue}
                onClick={() => changeQty(qty + p.pack)}
              >
                <Plus />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="icon tint"
              title={'Добавить ' + p.pack + ' ' + p.unit}
              aria-label={'Добавить ' + p.name}
              disabled={!!issue}
              onClick={() => changeQty(p.pack)}
            >
              <Plus />
            </button>
          )}
        </div>
        {issue && <small className="danger">{issue}</small>}
        {last && latest && (
          <small className="lastBuy">
            Брали {shortDate(shipmentDay(latest)!, false)} · {last.qty} {last.unit} по{' '}
            {money(last.priceAtOrder)}
          </small>
        )}
      </div>
    </ProductCard>
  )
}

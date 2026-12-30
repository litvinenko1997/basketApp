import type { Line } from '@/types/Line'
import { money } from '@/shared/lib/money'
import { ProductPeek } from '@/entities/catalog/ProductPeek'
import { shortDate } from '@/shared/lib/shortDate'
import type { Product } from '@/types/Product'
export function LineList({
  lines,
  products,
  editable = true,
}: {
  lines: Line[]
  products: Product[]
  editable?: boolean
}) {
  return (
    <div className="lines">
      {lines.map((l, i) => {
        const p = products.find((p) => p.id === l.productId)
        const sub = [l.sku, l.qty + ' ' + l.unit + ' × ' + money(l.priceAtOrder)]
          .filter(Boolean)
          .join(' · ')
        return (
          <div className="lineItem" key={i}>
            {p ? (
              <ProductPeek product={p} title={l.name} subtitle={sub} editable={editable} />
            ) : (
              <div>
                <b>{l.name}</b>
                <small>{sub}</small>
              </div>
            )}
            <b>{money(l.lineTotal)}</b>
            <small className="wide">
              НДС {l.vat}%{l.discount ? ' · скидка ' + l.discount + '%' : ''}
              {l.expires
                ? ' · годен до ' + shortDate(l.expires)
                : l.shelfDays
                  ? ' · срок хранения ' + l.shelfDays + ' дн.'
                  : ''}
            </small>
          </div>
        )
      })}
    </div>
  )
}

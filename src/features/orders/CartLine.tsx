import type { Line } from '@/types/Line'
import { useData } from '@/shared/db/useData'
import { money } from '@/shared/lib/money'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { ProductPeek } from '@/entities/catalog/ProductPeek'
export function CartLine({
  line: l,
  update,
  remove,
  limit,
}: {
  line: Line
  update: (n: number) => void
  remove: () => void
  limit?: number
}) {
  const { products } = useData(),
    p = products.find((v) => v.id === l.productId)
  return (
    <div className="cartLine stack compact">
      <div className="row spread">
        {p ? (
          <ProductPeek
            product={p}
            title={l.name}
            subtitle={money(l.priceAtOrder) + ' / ' + l.unit + ' · по ' + l.pack}
          />
        ) : (
          <b>{l.name} · удалён</b>
        )}
        <button
          className="icon subtle danger"
          type="button"
          aria-label="Удалить позицию"
          onClick={remove}
        >
          <Trash2 />
        </button>
      </div>
      <div className="row spread">
        <div className="counter">
          <button
            type="button"
            aria-label="Уменьшить"
            disabled={l.qty <= l.pack}
            onClick={() => update(l.qty - l.pack)}
          >
            <Minus />
          </button>
          <input
            aria-label={'Количество ' + l.name}
            type="number"
            required
            min={l.pack}
            step={l.pack}
            inputMode="numeric"
            value={l.qty || ''}
            onChange={(e) => update(Number(e.target.value))}
          />
          <button
            type="button"
            aria-label="Увеличить"
            disabled={limit !== undefined && l.qty + l.pack > limit}
            onClick={() => update(l.qty + l.pack)}
          >
            <Plus />
          </button>
        </div>
        <b className="lineTotal">{money(l.lineTotal)}</b>
      </div>
      {limit !== undefined && l.qty > limit && (
        <small className="danger">
          Доступно {limit} {l.unit}
        </small>
      )}
    </div>
  )
}

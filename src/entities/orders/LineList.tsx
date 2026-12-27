import type { Line } from '@/types/Line'
import { money } from '@/shared/lib/money'
export function LineList({ lines }: { lines: Line[] }) {
  return (
    <div>
      {lines.map((l, i) => (
        <div className="item" key={i}>
          <div>
            <b>{l.name}</b>
            <small>
              {l.sku} · {l.qty} {l.unit} × {money(l.priceAtOrder)} · НДС {l.vat}%{' '}
              {l.discount > 0 && ' · скидка ' + l.discount + '%'}
              {l.expires
                ? ' · годен до ' + l.expires.split('-').reverse().join('.')
                : l.shelfDays
                  ? ' · срок ' + l.shelfDays + ' дн.'
                  : ''}
            </small>
          </div>
          <b>{money(l.lineTotal)}</b>
        </div>
      ))}
    </div>
  )
}

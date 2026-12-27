import { useState } from 'react'
import { curve } from '@/shared/lib/curve'
import { money } from '@/shared/lib/money'
import type { series } from '@/entities/metrics/series'
export function SalesChart({ items }: { items: ReturnType<typeof series> }) {
  const [hover, set] = useState<number>()
  const max = Math.max(4, ...items.flatMap((t) => [t.sales, t.returns]))
  const step = 10 ** Math.floor(Math.log10(max / 4))
  const top = Math.ceil(max / (step * 4)) * step * 4
  const selected = hover !== undefined ? items[hover] : undefined
  const x = hover !== undefined && items.length > 1 ? hover / (items.length - 1) : 0.5
  return (
    <section className="panel chart">
      <div className="row spread wrap">
        <h2>Динамика продаж</h2>
        <div className="row legend">
          <span>Отгрузки</span>
          <span>Возвраты</span>
        </div>
      </div>
      <div
        className="plot"
        onPointerLeave={() => set(undefined)}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          set(
            Math.min(
              items.length - 1,
              Math.max(0, Math.round(((e.clientX - box.left) / box.width) * (items.length - 1))),
            ),
          )
        }}
      >
        {!items.some((i) => i.count || i.returns) && (
          <div className="chartEmpty">
            <b>За этот период продаж нет</b>
          </div>
        )}
        {[0, 1, 2, 3, 4].map((t) => (
          <div key={t} className="gridline" style={{ bottom: t * 25 + '%' }}>
            <span>
              {new Intl.NumberFormat('ru-RU', { notation: 'compact', maximumFractionDigits: 1 }).format(
                (top * t) / 4,
              )}
            </span>
          </div>
        ))}
        <svg
          className="graph"
          viewBox="0 0 640 200"
          preserveAspectRatio="none"
          role="img"
          aria-label="График продаж и возвратов в рублях"
        >
          <defs>
            <linearGradient id="sales" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="#7959ff" stopOpacity=".26" />
              <stop offset="1" stopColor="#7959ff" stopOpacity=".015" />
            </linearGradient>
          </defs>
          <path
            d={
              curve(
                items.map((i) => i.sales),
                640,
                200,
                top,
              ) + ' V200 H0 Z'
            }
            fill="url(#sales)"
          />
          {(['sales', 'returns'] as const).map((key) => (
            <path
              key={key}
              d={curve(
                items.map((i) => i[key]),
                640,
                200,
                top,
              )}
              fill="none"
              vectorEffect="non-scaling-stroke"
              stroke={key === 'sales' ? '#7051f4' : '#ff9679'}
              strokeWidth={key === 'sales' ? 3 : 2.5}
              strokeLinecap="round"
            />
          ))}
        </svg>
        {items.map((it, i) => (
          <div
            key={i}
            style={{ left: (items.length === 1 ? 0.5 : i / (items.length - 1)) * 100 + '%' }}
            className="tick"
          >
            {items.length <= 8 && <b style={{ bottom: (it.sales / top) * 100 + '%' }} />}
            {i % Math.ceil(items.length / 7) === 0 && <span>{it.label.split(' – ')[0]}</span>}
          </div>
        ))}
        {selected && (
          <div className="guide" style={{ left: x * 100 + '%' }}>
            <div className="tip" style={{ right: x > 0.55 ? 8 : 'auto' }}>
              {selected.label}
              <b>Отгрузки · {money(selected.sales)}</b>
              <b>Возвраты · {money(selected.returns)}</b>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

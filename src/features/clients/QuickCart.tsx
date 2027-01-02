import type { Order } from '@/types/Order'
import type { Product } from '@/types/Product'
import { useState } from 'react'
import { notify } from '@/shared/lib/notify'
type Quantities = Record<string, number>
export function QuickCart({
  clientId,
  orders,
  products,
  selected,
  apply,
}: {
  clientId: string
  orders: Order[]
  products: Product[]
  selected: Quantities
  apply: (items: Quantities) => void
}) {
  const key = 'basket.templates.' + clientId
  const [saved, set] = useState<{ name: string; items: Quantities }[]>(() =>
    JSON.parse(localStorage.getItem(key) ?? '[]'),
  )
  const recent = orders
    .filter((o) => !['Отменён', 'Черновик'].includes(o.status))
    .sort((a, b) => b.created.localeCompare(a.created))
    .slice(0, 5)
  const counts = new Map<string, number[]>()
  for (const order of recent)
    for (const l of order.lines) counts.set(l.productId, [...(counts.get(l.productId) ?? []), l.qty])
  const common = Object.fromEntries(
    Array.from(counts)
      .filter(([, q]) => q.length >= Math.ceil(recent.length / 2))
      .map(([id, q]) => [id, q.sort((a, b) => a - b)[Math.floor(q.length / 2)]]),
  )
  const actions = {
    save: (next: typeof saved) => {
      try {
        localStorage.setItem(key, JSON.stringify(next))
        set(next)
      } catch {
        notify('Не удалось сохранить шаблоны', true)
      }
    },
    load: (items: Quantities) => {
      const next: Quantities = {}
      for (const [id, qty] of Object.entries(items)) {
        const p = products.find((x) => x.id === id)
        if (p && qty % p.pack === 0 && (p.stockMode !== 'tracked' || qty <= p.stock)) next[id] = qty
      }
      if (!Object.keys(next).length) return notify('Нет доступных позиций', true)
      const skipped = Object.keys(items).length - Object.keys(next).length
      if (
        (skipped || Object.keys(selected).length) &&
        !confirm(
          (skipped ? 'Будет пропущено недоступных позиций · ' + skipped + '. ' : '') +
            'Заменить текущую корзину?',
        )
      )
        return
      apply(next)
    },
  }
  return (
    <details className="panel">
      <summary>Быстрый заказ и шаблоны</summary>
      <div className="stack">
        {recent.length > 0 && (
          <button
            onClick={() =>
              actions.load(Object.fromEntries(recent[0].lines.map((l) => [l.productId, l.qty])))
            }
          >
            Повторить последний заказ
          </button>
        )}
        {!!Object.keys(common).length && recent.length > 1 && (
          <button onClick={() => actions.load(common)}>
            Частые товары за последние {recent.length} заказов
          </button>
        )}
        <button
          disabled={!Object.keys(selected).length}
          onClick={() => {
            const name = prompt('Название шаблона')?.trim()
            if (name && (!saved.some((s) => s.name === name) || confirm('Заменить шаблон?')))
              actions.save([...saved.filter((s) => s.name !== name), { name, items: selected }])
          }}
        >
          Сохранить корзину как шаблон
        </button>
        {saved.map((s) => (
          <div key={s.name} className="row wrap">
            <button onClick={() => actions.load(s.items)}>
              {s.name} · {Object.keys(s.items).length}
            </button>
            <button
              onClick={() => {
                if (confirm('Удалить шаблон?')) actions.save(saved.filter((x) => x !== s))
              }}
            >
              Удалить
            </button>
          </div>
        ))}
        <small>Шаблоны и избранное сохраняются на этом устройстве.</small>
      </div>
    </details>
  )
}

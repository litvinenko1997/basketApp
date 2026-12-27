import type { Order } from '@/types/Order'
import { posted } from '@/entities/orders/posted'
import { shortDate } from '@/shared/lib/shortDate'
import { download } from '@/shared/lib/download'
import { Factory, Download } from 'lucide-react'
import Papa from 'papaparse'
export function Production({ date, orders }: { date: string; orders: Order[] }) {
  const lines = orders
    .filter((o) => posted(o) && o.date === date)
    .flatMap((o) => o.lines.filter((l) => l.daily))
  if (!lines.length) return null
  const rows = [...new Set(lines.map((l) => l.productId))].map((id) => {
    const group = lines.filter((l) => l.productId === id)
    return {
      Артикул: group[0].sku,
      Товар: group[0].name,
      Количество: group.reduce((n, l) => n + l.qty, 0),
      Единица: group[0].unit,
      Заказов: group.length,
    }
  })
  return (
    <details className="panel">
      <summary>
        <Factory size={18} /> Производство на {shortDate(date)} · {rows.length} поз.
      </summary>
      {rows.map((r) => (
        <div key={r.Артикул} className="item">
          <div>
            <b>{r.Товар}</b>
            <small>
              {r.Артикул} · заказов {r.Заказов}
            </small>
          </div>
          <b>
            {r.Количество} {r.Единица}
          </b>
        </div>
      ))}
      <button
        onClick={() =>
          download(
            new Blob(['\uFEFF' + Papa.unparse(rows, { delimiter: ';', escapeFormulae: true })], {
              type: 'text/csv;charset=utf-8',
            }),
            'production-' + date + '.csv',
          )
        }
      >
        <Download />
        План в CSV
      </button>
    </details>
  )
}

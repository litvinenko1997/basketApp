import type { Order } from '@/types/Order'
import { useState } from 'react'
import { posted } from '@/entities/orders/posted'
import { isOpen } from '@/entities/orders/isOpen'
import { shortDate } from '@/shared/lib/shortDate'
import { download } from '@/shared/lib/download'
import { Factory, Download } from 'lucide-react'
import { productionRows } from '@/entities/orders/productionRows'
import { ProductionActions } from '@/features/pdf/ProductionActions'
import Papa from 'papaparse'
export function Production({ date, orders }: { date: string; orders: Order[] }) {
  const [openOnly, toggle] = useState(false)
  const all = orders.filter((o) => posted(o) && o.date === date)
  if (!all.length) return null
  const selected = openOnly ? all.filter(isOpen) : all,
    rows = productionRows(selected)
  return (
    <section className="panel production stack compact">
      <div className="row spread wrap">
        <div className="row">
          <i className="glyph">
            <Factory size={19} />
          </i>
          <div>
            <h3>Сводка на {shortDate(date)}</h3>
            <small>
              Заявок {selected.length} · Клиентов {new Set(selected.map((o) => o.clientId)).size} ·
              Позиций {rows.length}
            </small>
          </div>
        </div>
        <ProductionActions date={date} orders={selected} openOnly={openOnly} />
      </div>
      <div className="row spread wrap">
        <details className="grow">
          <summary>Количество по товарам</summary>
          {rows.map((r, i) => (
            <div key={i} className="item">
              <div>
                <b>{r.name}</b>
                <small>
                  {r.sku} · заявок {r.orders}
                </small>
              </div>
              <b>
                {r.qty} {r.unit}
              </b>
            </div>
          ))}
          {!!rows.length && (
            <button
              onClick={() =>
                download(
                  new Blob(
                    [
                      '\uFEFF' +
                        Papa.unparse(
                          rows.map((r) => ({
                            Артикул: r.sku,
                            Товар: r.name,
                            Количество: r.qty,
                            Единица: r.unit,
                            Заявок: r.orders,
                          })),
                          { delimiter: ';', escapeFormulae: true },
                        ),
                    ],
                    { type: 'text/csv;charset=utf-8' },
                  ),
                  'production-' + date + '.csv',
                )
              }
            >
              <Download />
              План в CSV
            </button>
          )}
        </details>
        <label className="check">
          <input type="checkbox" checked={openOnly} onChange={(e) => toggle(e.target.checked)} />
          Только к отгрузке
        </label>
      </div>
    </section>
  )
}

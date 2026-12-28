import type { Order } from '@/types/Order'
import { visitQueue } from '@/entities/clients/visitQueue'
import { useData } from '@/shared/db/useData'
import { VisitQueue } from './VisitQueue'
import { posted } from '@/entities/orders/posted'
import { isOpen } from '@/entities/orders/isOpen'
import { shortDate } from '@/shared/lib/shortDate'
import { download } from '@/shared/lib/download'
import { Factory, Download } from 'lucide-react'
import { productionRows } from '@/entities/orders/productionRows'
import { ProductionActions } from '@/features/pdf/ProductionActions'
import Papa from 'papaparse'
export function Production({ date, orders }: { date: string; orders: Order[] }) {
  const { clients, today } = useData()
  const pending = visitQueue(clients, orders, today, date)
  const selected = orders.filter((o) => posted(o) && isOpen(o) && o.date === date)
  const rows = productionRows(selected)
  if (!selected.length && !pending.length) return null
  return (
    <>
      <VisitQueue rows={pending} plan />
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
          <ProductionActions
            date={date}
            orders={selected}
            blocked={!!pending.length}
            key={JSON.stringify([pending.length, rows])}
          />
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
            {!!rows.length && !pending.length && (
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
        </div>
      </section>
    </>
  )
}

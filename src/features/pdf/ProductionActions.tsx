import { useState, useEffect } from 'react'
import type { Order } from '@/types/Order'
import { task } from '@/shared/lib/task'
import { Modal } from '@/shared/ui/Modal'
import { sharePdf } from '@/features/pdf/sharePdf'
import { download } from '@/shared/lib/download'
import { FileText, Share2, Download, Copy, ExternalLink } from 'lucide-react'
import { productionRows } from '@/entities/orders/productionRows'
import { productionPlanText } from './productionPlanText'
import Papa from 'papaparse'
export function ProductionActions({
  date,
  orders,
  blocked,
}: {
  date: string
  orders: Order[]
  blocked: boolean
}) {
  const [file, set] = useState<File>(),
    [url, show] = useState('')
  const rows = productionRows(orders)
  useEffect(() => {
    if (!file) return
    const u = URL.createObjectURL(file)
    show(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  return (
    <>
      <button
        className="primary shortAction"
        disabled={blocked || !orders.length}
        title="Открыть план производства в PDF"
        aria-label="Открыть план производства в PDF"
        onClick={() =>
          void task(async () => {
            const { buildProductionPdf } = await import('./buildProductionPdf')
            set(await buildProductionPdf(date, orders))
          })
        }
      >
        <FileText />
      </button>
      {!blocked && !!rows.length && (
        <button
          className="icon shortAction"
          title="Скачать план производства CSV"
          aria-label="Скачать план производства CSV"
          onClick={() =>
            download(
              new Blob(
                [
                  '\uFEFF' +
                    Papa.unparse(
                      rows.map((row) => ({
                        Артикул: row.sku,
                        Товар: row.name,
                        Количество: row.qty,
                        Единица: row.unit,
                        Заявок: row.orders,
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
        </button>
      )}
      {!blocked && file && url && (
        <Modal
          title={file.name}
          close={() => {
            set(undefined)
            show('')
          }}
        >
          <div className="row productionActions">
            <a
              className="icon"
              href={url}
              target="_blank"
              rel="noreferrer"
              title="Открыть PDF отдельно"
              aria-label="Открыть PDF отдельно"
            >
              <ExternalLink />
            </a>
            <button
              className="icon"
              title="Скачать PDF"
              aria-label="Скачать PDF"
              onClick={() => download(file, file.name)}
            >
              <Download />
            </button>
            <button
              className="icon primary"
              title="Поделиться PDF"
              aria-label="Поделиться PDF"
              onClick={() => void task(() => sharePdf(file))}
            >
              <Share2 />
            </button>
            <button
              className="icon"
              title="Скопировать план текстом"
              aria-label="Скопировать план текстом"
              onClick={() =>
                void task(
                  () => navigator.clipboard.writeText(productionPlanText(date, orders)),
                  'План производства скопирован',
                )
              }
            >
              <Copy />
            </button>
          </div>
          <iframe className="productionPdf" title="План на день" src={url} />
        </Modal>
      )}
    </>
  )
}

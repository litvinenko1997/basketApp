import { useState, useEffect } from 'react'
import type { Order } from '@/types/Order'
import { task } from '@/shared/lib/task'
import { Modal } from '@/shared/ui/Modal'
import { sharePdf } from '@/features/pdf/sharePdf'
import { download } from '@/shared/lib/download'
import { FileText, Share2, Download } from 'lucide-react'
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
  useEffect(() => {
    if (!file) return
    const u = URL.createObjectURL(file)
    show(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  return (
    <>
      <button
        className="primary"
        disabled={blocked || !orders.length}
        onClick={() =>
          void task(async () => {
            const { buildProductionPdf } = await import('./buildProductionPdf')
            set(await buildProductionPdf(date, orders))
          })
        }
      >
        <FileText />
        План в PDF
      </button>
      {!blocked && file && url && (
        <Modal
          title={file.name}
          close={() => {
            set(undefined)
            show('')
          }}
        >
          <div className="row wrap">
            <a className="btn" href={url} target="_blank" rel="noreferrer">
              Открыть отдельно
            </a>
            <button onClick={() => download(file, file.name)}>
              <Download />
              Скачать PDF
            </button>
            <button className="primary" onClick={() => void task(() => sharePdf(file))}>
              <Share2 />
              Поделиться
            </button>
          </div>
          <iframe title="План на день" src={url} />
        </Modal>
      )}
    </>
  )
}

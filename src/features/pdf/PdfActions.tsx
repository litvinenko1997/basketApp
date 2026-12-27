import { useState, useEffect } from 'react'
import { Eye, Download, RefreshCw, Share2 } from 'lucide-react'
import { getDocument } from '@/features/pdf/getDocument'
import { pdfFile } from '@/features/pdf/pdfFile'
import { download } from '@/shared/lib/download'
import { sharePdf } from '@/features/pdf/sharePdf'
import { task } from '@/shared/lib/task'
import { Modal } from '@/shared/ui/Modal'
export function PdfActions({ id, compact = false }: { id: string; compact?: boolean }) {
  const [file, set] = useState<File>(),
    [url, show] = useState('')
  useEffect(() => {
    if (!file) return
    const u = URL.createObjectURL(file)
    show(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  return (
    <div className="row wrap pdfActions">
      <button onClick={() => void task(async () => set(pdfFile(await getDocument(id))))}>
        <Eye />
        {compact ? 'PDF' : 'Открыть PDF'}
      </button>
      <button
        aria-label="Скачать PDF"
        onClick={() =>
          void task(async () => {
            const f = pdfFile(await getDocument(id))
            download(f, f.name)
          })
        }
      >
        <Download />
        {!compact && 'Скачать'}
      </button>
      {!compact && (
        <>
          <button
            onClick={() =>
              void task(async () => {
                const f = pdfFile(await getDocument(id))
                if (
                  navigator.userActivation?.isActive === false &&
                  typeof navigator.share === 'function'
                )
                  set(f)
                else await sharePdf(f)
              })
            }
          >
            <Share2 />
            Поделиться
          </button>
          <button
            className="icon"
            aria-label="Пересоздать PDF"
            title="Пересоздать PDF"
            onClick={() =>
              void task(async () => set(pdfFile(await getDocument(id, true))), 'PDF обновлён')
            }
          >
            <RefreshCw />
          </button>
        </>
      )}
      {file && url && (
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
              Скачать
            </button>
            <button className="primary" onClick={() => void task(() => sharePdf(file))}>
              <Share2 />
              Поделиться
            </button>
          </div>
          <iframe title="Накладная PDF" src={url} />
        </Modal>
      )}
    </div>
  )
}

import { useState, useEffect } from 'react'
import { Eye, Download, ExternalLink, RefreshCw, Share2 } from 'lucide-react'
import { getDocument } from '@/features/pdf/getDocument'
import { pdfFile } from '@/features/pdf/pdfFile'
import { download } from '@/shared/lib/download'
import { sharePdf } from '@/features/pdf/sharePdf'
import { task } from '@/shared/lib/task'
import { Modal } from '@/shared/ui/Modal'
import type { Invoice } from '@/types/Invoice'
export function PdfActions({
  id,
  compact = false,
  eyeOnly = false,
  loadDocument,
}: {
  id: string
  compact?: boolean
  eyeOnly?: boolean
  loadDocument?: (rebuild: boolean) => Promise<Invoice>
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
    <div className="row wrap pdfActions">
      <button
        className="icon"
        title="Открыть PDF"
        aria-label="Открыть PDF"
        onClick={() =>
          void task(async () =>
            set(pdfFile(await (loadDocument ? loadDocument(false) : getDocument(id)))),
          )
        }
      >
        <Eye />
      </button>
      {!eyeOnly && (
        <button
          className="icon"
          aria-label="Скачать PDF"
          title="Скачать PDF"
          onClick={() =>
            void task(async () => {
              const f = pdfFile(await (loadDocument ? loadDocument(false) : getDocument(id)))
              download(f, f.name)
            })
          }
        >
          <Download />
        </button>
      )}
      {!compact && (
        <>
          <button
            className="icon"
            aria-label="Поделиться"
            title="Поделиться"
            onClick={() =>
              void task(async () => {
                const f = pdfFile(await (loadDocument ? loadDocument(false) : getDocument(id)))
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
          </button>
          <button
            className="icon"
            aria-label="Пересоздать PDF"
            title="Пересоздать PDF"
            onClick={() =>
              void task(
                async () =>
                  set(pdfFile(await (loadDocument ? loadDocument(true) : getDocument(id, true)))),
                'PDF обновлён',
              )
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
            <a
              className="icon"
              href={url}
              target="_blank"
              rel="noreferrer"
              aria-label="Открыть отдельно"
              title="Открыть отдельно"
            >
              <ExternalLink />
            </a>
            <button
              className="icon"
              aria-label="Скачать"
              title="Скачать"
              onClick={() => download(file, file.name)}
            >
              <Download />
            </button>
            <button
              className="icon primary"
              aria-label="Поделиться"
              title="Поделиться"
              onClick={() => void task(() => sharePdf(file))}
            >
              <Share2 />
            </button>
          </div>
          <iframe
            title={file.name.startsWith('Акт-сверки') ? 'Акт сверки PDF' : 'Накладная PDF'}
            src={url}
          />
        </Modal>
      )}
    </div>
  )
}

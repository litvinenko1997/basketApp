import type { Client } from '@/types/Client'
import type { Order } from '@/types/Order'
import { Modal } from '@/shared/ui/Modal'
import { useState, useEffect } from 'react'
import { MessageSquareText, Share2, Copy } from 'lucide-react'
import { invoiceText } from './invoiceText'
import { smsUrl } from './smsUrl'
import { balance } from '@/entities/orders/balance'
import { task } from '@/shared/lib/task'
import { posted } from '@/entities/orders/posted'
import { sharePdf } from '@/features/pdf/sharePdf'
import { getDocument } from '@/features/pdf/getDocument'
import { pdfFile } from '@/features/pdf/pdfFile'
export function InvoiceMessage({ order: o, client: c }: { order: Order; client?: Client }) {
  const [open, show] = useState(false),
    [index, set] = useState(0),
    [receipt, mode] = useState(false),
    [file, load] = useState<File>(),
    [feedback, note] = useState('')
  const choices = [
    {
      name: c?.contact ?? o.buyer.contact ?? o.buyer.name,
      phone: c?.phone ?? o.buyer.phone,
      position: c?.position,
    },
    ...(c?.phones ?? []),
  ].filter((p) => !!p.phone)
  const to = choices[index] ?? choices[0]
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  const paid = balance(o) <= 0
  const text = open ? invoiceText(o, receipt && paid) : ''
  useEffect(() => {
    if (!open) return
    let active = true
    load(undefined)
    void getDocument(o.id)
      .then((d) => {
        if (active) load(pdfFile(d))
      })
      .catch(() => {
        if (active) note('Не удалось открыть PDF. Пересоздайте его в заявке.')
      })
    return () => {
      active = false
    }
  }, [open, o])
  if (!posted(o)) return null
  const direct = mobile && choices.length === 1
  return (
    <>
      {direct ? (
        <a
          className="icon tint"
          title="Отправить накладную по SMS"
          aria-label="Отправить накладную по SMS"
          href={smsUrl(to.phone, invoiceText(o))}
        >
          <MessageSquareText />
        </a>
      ) : (
        <button
          className="icon tint"
          title="Отправить накладную по SMS"
          aria-label="Отправить накладную по SMS"
          onClick={() => {
            mode(false)
            show(true)
          }}
        >
          <MessageSquareText />
        </button>
      )}
      {direct && (
        <button
          className="icon messageMore"
          aria-label="Отправить PDF с текстом"
          title="Отправить PDF с текстом"
          onClick={() => {
            mode(false)
            show(true)
          }}
        >
          <Share2 />
        </button>
      )}
      {open && (
        <Modal title="Сообщение клиенту" close={() => show(false)}>
          <div className="stack">
            {choices.length ? (
              <label>
                Получатель SMS
                <select value={index} onChange={(e) => set(Number(e.target.value))}>
                  {choices.map((p, i) => (
                    <option value={i} key={i}>
                      {[p.name || c?.contact, p.position, p.phone].filter(Boolean).join(' · ')}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="notice">
                Для SMS{' '}
                <a className="link" href={'#/clients/edit/' + o.clientId}>
                  добавьте телефон
                </a>
                . Можно поделиться PDF или скопировать текст.
              </div>
            )}
            {paid && (
              <div className="seg">
                <button className={!receipt ? 'active' : ''} onClick={() => mode(false)}>
                  Накладная
                </button>
                <button className={receipt ? 'active' : ''} onClick={() => mode(true)}>
                  Об оплате
                </button>
              </div>
            )}
            <textarea
              className="smsText"
              readOnly
              aria-label="Текст сообщения"
              value={text}
              rows={Math.min(14, text.split('\n').length + 2)}
            />
            <small>
              SMS передаёт текст. Проверьте его и подтвердите отправку в приложении сообщений. Для PDF
              выберите получателя в меню телефона. Длинный текст может разделиться на несколько SMS.
            </small>
            <div className="row wrap">
              {!!choices.length && (
                <a className="btn primary" href={smsUrl(to.phone, text)}>
                  <MessageSquareText /> SMS
                </a>
              )}
              <button
                onClick={() =>
                  void navigator.clipboard
                    .writeText(text)
                    .then(() => note('Текст скопирован'))
                    .catch(() => note('Выделите текст и скопируйте вручную'))
                }
              >
                <Copy /> Копировать
              </button>
              <button disabled={!file} onClick={() => file && void task(() => sharePdf(file, text))}>
                <Share2 /> PDF и текст
              </button>
            </div>
            {feedback && <small>{feedback}</small>}
          </div>
        </Modal>
      )}
    </>
  )
}

import type { Client } from '@/types/Client'
import type { Order } from '@/types/Order'
import { Modal } from '@/shared/ui/Modal'
import { useState, useEffect, useRef } from 'react'
import { MessageSquareText, Share2, Copy, ChevronDown } from 'lucide-react'
import { invoiceText } from './invoiceText'
import { smsUrl } from './smsUrl'
import { balance } from '@/entities/orders/balance'
import { task } from '@/shared/lib/task'
import { posted } from '@/entities/orders/posted'
import { sharePdf } from '@/features/pdf/sharePdf'
import { getDocument } from '@/features/pdf/getDocument'
import { pdfFile } from '@/features/pdf/pdfFile'
import { useData } from '@/shared/db/useData'
import { db } from '@/shared/db/db'
import { Settings, invoiceShareTargets, type InvoiceShareTarget } from '@/types/Settings'
import { invoiceMessengerUrl, invoiceShareTargetLabels } from './invoiceMessengerUrl'
import { download } from '@/shared/lib/download'
export function InvoiceMessage({ order: o, client: c }: { order: Order; client?: Client }) {
  const { settings } = useData()
  const [open, show] = useState(false),
    [index, set] = useState(0),
    [receipt, mode] = useState(false),
    [file, load] = useState<File>(),
    [feedback, note] = useState(''),
    [shareTarget, setShareTarget] = useState<InvoiceShareTarget>(settings.invoiceShareTarget ?? 'share')
  const shareMenu = useRef<HTMLDetailsElement>(null)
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
    setShareTarget(settings.invoiceShareTarget ?? 'share')
  }, [settings.invoiceShareTarget])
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
                Получатель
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
                Для отправки в мессенджер{' '}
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
            <div className="invoiceMessageActions">
              {!!choices.length && (
                <a
                  className="icon primary"
                  href={smsUrl(to.phone, text)}
                  aria-label="Отправить SMS"
                  title="Отправить SMS"
                >
                  <MessageSquareText />
                </a>
              )}
              <button
                className="icon"
                aria-label="Скопировать текст"
                title="Скопировать текст"
                onClick={() =>
                  void navigator.clipboard
                    .writeText(text)
                    .then(() => note('Текст скопирован'))
                    .catch(() => note('Выделите текст и скопируйте вручную'))
                }
              >
                <Copy />
              </button>
              <div className="invoiceShareControl">
                {shareTarget === 'share' ? (
                  <button
                    className="icon primary"
                    aria-label="Поделиться PDF и текстом"
                    title="Поделиться PDF и текстом"
                    disabled={!file}
                    onClick={() => file && void task(() => sharePdf(file, text))}
                  >
                    <Share2 />
                  </button>
                ) : to?.phone ? (
                  <a
                    className="icon primary"
                    href={invoiceMessengerUrl(shareTarget, to.phone, text)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Открыть ${invoiceShareTargetLabels[shareTarget]}`}
                    title={`Открыть ${invoiceShareTargetLabels[shareTarget]}`}
                    onClick={() => {
                      if (file) download(file, file.name)
                      if (shareTarget === 'max') {
                        const clipboard = navigator.clipboard?.writeText(text)
                        if (clipboard)
                          void clipboard.then(
                            () =>
                              note(
                                file
                                  ? 'Текст скопирован. PDF скачан; прикрепите его в чате MAX.'
                                  : 'Текст скопирован. Прикрепите PDF в чате MAX.',
                              ),
                            () => note('Чат MAX открыт. Вставьте текст и прикрепите PDF.'),
                          )
                        else note('Чат MAX открыт. Вставьте текст и прикрепите PDF.')
                      } else {
                        note(
                          file
                            ? 'Чат открыт с текстом. PDF скачан; прикрепите его вручную.'
                            : 'Чат открыт с текстом.',
                        )
                      }
                    }}
                  >
                    <Share2 />
                  </a>
                ) : (
                  <button
                    className="icon primary"
                    aria-label="Добавьте телефон клиента"
                    title="Добавьте телефон клиента"
                    onClick={() => note('Добавьте телефон клиента, чтобы открыть чат в мессенджере.')}
                  >
                    <Share2 />
                  </button>
                )}
                <details className="menu invoiceShareMenu" ref={shareMenu}>
                  <summary className="icon invoiceShareArrow" aria-label="Изменить способ отправки">
                    <ChevronDown />
                  </summary>
                  <div className="panel stack">
                    {invoiceShareTargets.map((target) =>
                      target !== 'share' && to?.phone ? (
                        <a
                          key={target}
                          className={`btn${shareTarget === target ? ' active' : ''}`}
                          href={invoiceMessengerUrl(target, to.phone, text)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            shareMenu.current?.removeAttribute('open')
                            if (target !== shareTarget) {
                              void task(async () => {
                                await db.settings.put(
                                  Settings.parse({ ...settings, invoiceShareTarget: target }),
                                )
                                setShareTarget(target)
                              }, 'Способ отправки сохранён')
                            }
                            if (file) download(file, file.name)
                            if (target === 'max') {
                              const clipboard = navigator.clipboard?.writeText(text)
                              if (clipboard)
                                void clipboard.then(
                                  () =>
                                    note(
                                      file
                                        ? 'Текст скопирован. PDF скачан; прикрепите его в чате MAX.'
                                        : 'Текст скопирован. Прикрепите PDF в чате MAX.',
                                    ),
                                  () => note('Чат MAX открыт. Вставьте текст и прикрепите PDF.'),
                                )
                              else note('Чат MAX открыт. Вставьте текст и прикрепите PDF.')
                            } else {
                              note(
                                file
                                  ? 'Чат открыт с текстом. PDF скачан; прикрепите его вручную.'
                                  : 'Чат открыт с текстом.',
                              )
                            }
                          }}
                        >
                          {invoiceShareTargetLabels[target]}
                        </a>
                      ) : (
                        <button
                          key={target}
                          className={shareTarget === target ? 'active' : ''}
                          onClick={() => {
                            shareMenu.current?.removeAttribute('open')
                            if (target === shareTarget) return
                            void task(async () => {
                              await db.settings.put(
                                Settings.parse({ ...settings, invoiceShareTarget: target }),
                              )
                              setShareTarget(target)
                            }, 'Способ отправки сохранён')
                          }}
                        >
                          {invoiceShareTargetLabels[target]}
                        </button>
                      ),
                    )}
                  </div>
                </details>
              </div>
            </div>
            {feedback && <small>{feedback}</small>}
          </div>
        </Modal>
      )}
    </>
  )
}

import { FileSpreadsheet } from 'lucide-react'
import { useState } from 'react'
import { Modal } from '@/shared/ui/Modal'
import type { ClientSheet } from '@/types/ClientSheet'
import { readClientFile } from './readClientFile'
import { ImportPreview } from './ImportPreview'
import { detectTable } from './detectTable'
export function ClientImport({ done }: { done: () => void }) {
  const [open, show] = useState(false),
    [sheets, set] = useState<ClientSheet[]>([]),
    [index, pick] = useState(0),
    [busy, wait] = useState(false),
    [error, note] = useState(''),
    [name, title] = useState('')
  return (
    <>
      <button
        className="btn shortAction"
        title="Импорт из Excel"
        aria-label="Импорт из Excel"
        onClick={() => {
          show(true)
          note('')
          set([])
        }}
      >
        <FileSpreadsheet />
        <span>Импорт из Excel</span>
      </button>
      {open && (
        <Modal
          title="Импорт клиентов"
          close={() => {
            if (!busy) {
              show(false)
              set([])
            }
          }}
        >
          <section className="stack clientImport">
            <div className="importChoices">
              <label>
                Файл Excel, CSV или TSV
                <input
                  type="file"
                  accept=".xlsx,.csv,.tsv"
                  disabled={busy}
                  onChange={async (e) => {
                    const f = e.currentTarget.files?.[0]
                    if (!f) return
                    const field = e.currentTarget
                    note('')
                    set([])
                    wait(true)
                    title(f.name)
                    try {
                      const all = (await readClientFile(f)).filter((s) => s.rows.length > 1)
                      if (!all.length) throw Error('Не нашёл таблицу с клиентами')
                      const scores = all.map((s) => detectTable(s).score)
                      pick(scores.indexOf(Math.max(...scores)))
                      set(all)
                    } catch (err) {
                      field.value = ''
                      note(
                        err instanceof Error && /[а-я]/i.test(err.message)
                          ? err.message
                          : 'Не удалось прочитать книгу. Проверьте формат XLSX и защиту паролем.',
                      )
                    } finally {
                      wait(false)
                    }
                  }}
                />
              </label>
              {sheets.length > 1 && (
                <label>
                  Лист
                  <select value={index} onChange={(e) => pick(+e.target.value)}>
                    {sheets.map((s, i) => (
                      <option key={i} value={i}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {error && (
              <div role="alert" className="notice danger">
                {error}
              </div>
            )}
            {busy ? (
              <p role="status">Читаю таблицу…</p>
            ) : sheets.length ? (
              <ImportPreview
                key={index}
                sheet={sheets[index]}
                file={name}
                done={() => {
                  set([])
                  show(false)
                  done()
                }}
              />
            ) : (
              <div className="notice">
                Выберите .xlsx, .csv или .tsv. Проверьте лист и соответствие колонок перед сохранением.
                Обработка выполняется на устройстве.
              </div>
            )}
          </section>
        </Modal>
      )}
    </>
  )
}

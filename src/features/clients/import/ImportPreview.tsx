import { useMemo, useState } from 'react'
import type { ClientSheet } from '@/types/ClientSheet'
import type { ClientColumns } from '@/types/ClientColumns'
import { columnLabels } from '@/types/ClientColumns'
import { useData } from '@/shared/db/useData'
import { detectColumns } from './detectColumns'
import { detectTable } from './detectTable'
import { prepareClientBatch } from './prepareClientBatch'
import { insertClients } from './insertClients'
import { task } from '@/shared/lib/task'
import { Download } from 'lucide-react'
export function ImportPreview({
  sheet,
  file,
  done,
}: {
  sheet: ClientSheet
  file: string
  done: () => void
}) {
  const { clients, today } = useData()
  const [header, select] = useState(() => detectTable(sheet).header),
    [fields, edit] = useState(() => detectColumns(sheet, header))
  const batch = useMemo(
    () => prepareClientBatch(file, sheet, header, fields, clients, today),
    [file, sheet, header, fields, clients, today],
  )
  const group = batch.clients
  const duplicate = fields.find(
    (role, i) => !['extra', 'skip', 'phone', 'notes'].includes(role) && fields.indexOf(role) !== i,
  )
  const visible = fields
    .map((_, i) => i)
    .filter(
      (i) =>
        sheet.rows[header].values[i] ||
        sheet.rows.slice(header + 1, header + 120).some((r) => r.values[i]),
    )
  const recognized = visible.filter((i) => !['extra', 'skip'].includes(fields[i]))
  return (
    <>
      <div className="importHead">
        <div>
          <strong>{file}</strong>
          <small>Новые клиенты получат статус «Знакомство»</small>
        </div>
        <label>
          Строка заголовков
          <select
            value={header}
            onChange={(e) => {
              select(+e.target.value)
              edit(detectColumns(sheet, +e.target.value))
            }}
          >
            {sheet.rows.slice(0, 100).map((r, i) => (
              <option key={i} value={i}>
                {r.number} · {r.values.filter(Boolean).join(' / ').slice(0, 84)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="importStats">
        {[
          ['Новых', group.length],
          ['Без телефона', group.filter((c) => !c.phone).length],
          ['С GPS', group.filter((c) => c.gps).length],
          ['Совпадений', batch.duplicates],
          ['Пропущено', batch.errors.length],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <details open={recognized.length < visible.length || !group.length || !!duplicate}>
        <summary>
          Колонки · определено {recognized.length} из {visible.length}
        </summary>
        <div className="columnGrid">
          {visible.map((i) => (
            <label key={i}>
              <b>{sheet.rows[header].values[i] || 'Колонка ' + (i + 1)}</b>
              <select
                aria-label={'Поле ' + (sheet.rows[header].values[i] || i + 1)}
                value={fields[i]}
                onChange={(e) => {
                  const next = [...fields] as ClientColumns
                  next[i] = e.target.value as ClientColumns[number]
                  edit(next)
                }}
              >
                {Object.entries(columnLabels).map(([v, s]) => (
                  <option key={v} value={v}>
                    {s}
                  </option>
                ))}
              </select>
              <small>
                {sheet.rows
                  .slice(header + 1, header + 100)
                  .find((r) => r.values[i])
                  ?.values[i]?.slice(0, 60) || '—'}
              </small>
            </label>
          ))}
        </div>
      </details>
      {duplicate && (
        <div className="notice danger">
          Несколько колонок для поля «{columnLabels[duplicate]}». Оставьте одну, для остальных выберите
          «Доп. сведения».
        </div>
      )}
      {!fields.includes('outlet') && !fields.includes('name') && (
        <div className="notice">
          Выберите лист с клиентами и назначьте колонку «Наименование» или «Название точки».
        </div>
      )}
      {!!batch.errors.length && (
        <details>
          <summary>Пропущенные строки · {batch.errors.length}</summary>
          <div className="rowIssues">
            {batch.errors.slice(0, 100).map((r) => (
              <p key={r.row}>
                № {r.row} · {r.reason}
              </p>
            ))}
            {batch.errors.length > 100 && <small>Показаны первые 100 строк</small>}
          </div>
        </details>
      )}
      {!!batch.warnings.length && (
        <div className="notice">
          Проверьте адрес, координаты или телефон в строках {batch.warnings.slice(0, 20).join(', ')}
          {batch.warnings.length > 20 ? ' и ещё ' + (batch.warnings.length - 20) : ''}. Исходные значения
          останутся в карточке.
        </div>
      )}
      {!!group.length && (
        <div className="exampleClients">
          <h3>Пример карточек</h3>
          {group.slice(0, 3).map((c) => (
            <article key={c.id}>
              <b>{c.name}</b>
              <span>
                {[c.route, c.stop ? '№ ' + c.stop : '', c.kind, c.address].filter(Boolean).join(' · ')}
              </span>
              <small>
                {c.phone || 'Нет телефона'}
                {c.phones?.length ? ' и ещё ' + c.phones.length : ''}
              </small>
            </article>
          ))}
        </div>
      )}
      <small>
        Существующие карточки сохраняются без изменений. Все значения строки и ссылки, кроме пропущенных
        колонок, доступны в «Контактах». По умолчанию оплата сразу, визиты по договорённости.
      </small>
      <div className="row end importConfirm">
        <button
          className="primary"
          disabled={!group.length || !!duplicate}
          onClick={() =>
            void task(async () => {
              await insertClients(group)
              done()
            }, 'Добавлено клиентов · ' + group.length)
          }
        >
          <Download />
          Добавить клиентов · {group.length}
        </button>
      </div>
    </>
  )
}

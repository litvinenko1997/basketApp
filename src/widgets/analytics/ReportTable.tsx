import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import type { Period } from '@/types/Period'
import type { ReactNode } from 'react'
import { Search } from '@/shared/ui/Search'
import { SelectFilter } from '@/shared/ui/SelectFilter'
import { useEffect, useState } from 'react'
import { matches } from '@/shared/lib/matches'
import { reportValue } from '@/entities/analytics/reportValue'
import { exportReport } from '@/features/analytics/exportReport'
import { Download, ChevronRight, ChevronLeft, ArrowUpDown, Eye, ExternalLink } from 'lucide-react'
import { sum } from '@/shared/lib/sum'
import { Empty } from '@/shared/ui/Empty'
import { Modal } from '@/shared/ui/Modal'
import { task } from '@/shared/lib/task'
import { download } from '@/shared/lib/download'
export function ReportTable({
  report: r,
  period,
  open,
  rowAction,
  groupFilterLabel,
  groupAllLabel,
}: {
  report: Report
  period: Period
  open: (row: ReportRow) => void
  rowAction?: (row: ReportRow) => ReactNode
  groupFilterLabel?: string
  groupAllLabel?: string
}) {
  const [q, query] = useState(''),
    [group, filter] = useState(''),
    [order, sort] = useState<{ index: number; desc: boolean }>(),
    [page, move] = useState(0),
    [pdf, setPdf] = useState<File>(),
    [pdfUrl, setPdfUrl] = useState('')
  const base = r.trend ? r.rows.filter((row) => row.links.length) : r.rows
  const groups = [...new Set(base.map((row) => row.group ?? '').filter(Boolean))]
  const rows = base.filter(
    (row) =>
      (!group || row.group === group) &&
      matches(
        q,
        row.title,
        row.note,
        row.group ?? '',
        ...row.values.flatMap((v, i) => [
          String(v),
          !q.trim() || !r.columns[i] ? '' : reportValue(v, r.columns[i]),
        ]),
      ),
  )
  if (order)
    rows.sort((a, b) => {
      const av = order.index < 0 ? a.title : a.values[order.index],
        bv = order.index < 0 ? b.title : b.values[order.index]
      const sign = order.desc ? -1 : 1
      return (
        sign *
        (typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv), 'ru', { numeric: true }))
      )
    })
  const last = Math.max(0, Math.ceil(rows.length / 25) - 1),
    current = Math.min(last, page)
  const visibleRows = rows.slice(current * 25, current * 25 + 25)
  useEffect(() => {
    if (!pdf) return
    const url = URL.createObjectURL(pdf)
    setPdfUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [pdf])
  return (
    <section className="panel resultsPanel">
      <div className="row spread wrap">
        <h2>
          {r.trend ? 'Операции' : r.title} · {rows.length}
        </h2>
        <div className="row">
          <button
            className="icon tint"
            disabled={!rows.length}
            onClick={() => exportReport(r, rows, period)}
            title="Скачать таблицу в Excel"
            aria-label="Скачать таблицу в Excel"
          >
            <Download />
          </button>
          <button
            className="icon tint"
            disabled={!rows.length}
            onClick={() =>
              void task(async () => {
                const { buildReportPdf } = await import('@/features/analytics/buildReportPdf')
                setPdf(await buildReportPdf(r, rows, period))
              })
            }
            title="Просмотреть таблицу в PDF"
            aria-label="Просмотреть таблицу в PDF"
          >
            <Eye />
          </button>
        </div>
      </div>
      <div className="row wrap resultTools">
        <Search
          value={q}
          placeholder="Поиск по таблице"
          change={(v) => {
            query(v)
            move(0)
          }}
        />
        {(groups.length > 0 || !!group) && (
          <SelectFilter
            label={groupFilterLabel ?? 'Все группы'}
            allLabel={groupAllLabel}
            values={groups}
            value={group}
            change={(v) => {
              filter(v)
              move(0)
            }}
          />
        )}
      </div>
      {rows.length ? (
        <div className="resultScroll" tabIndex={0} role="region" aria-label="Подробная таблица">
          <table>
            <thead>
              <tr>
                {[r.first, ...r.columns.map((c) => c[0])].map((name, i) => (
                  <th
                    key={name}
                    aria-sort={
                      order?.index === i - 1 ? (order.desc ? 'descending' : 'ascending') : 'none'
                    }
                  >
                    <button
                      className="link"
                      onClick={() => {
                        sort({ index: i - 1, desc: order?.index === i - 1 ? !order.desc : i > 0 })
                        move(0)
                      }}
                    >
                      {name}
                      {order?.index === i - 1 ? order.desc ? ' ↓' : ' ↑' : <ArrowUpDown size={11} />}
                    </button>
                  </th>
                ))}
                {rowAction && <th scope="col">Действие</th>}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.id} onClick={() => open(row)}>
                  <th scope="row">
                    <button className="link" title={row.note}>
                      {row.title}
                      <ChevronRight size={13} />
                    </button>
                    <small>{row.note}</small>
                    {row.bar !== undefined && (
                      <div className="proportion">
                        <i style={{ width: Math.min(100, row.bar * 100) + '%' }} />
                      </div>
                    )}
                  </th>
                  {r.columns.map((c, i) => (
                    <td key={i} className={Number(row.values[i]) < 0 ? 'negative' : ''}>
                      {reportValue(row.values[i], c)}
                    </td>
                  ))}
                  {rowAction && <td onClick={(event) => event.stopPropagation()}>{rowAction(row)}</td>}
                </tr>
              ))}
            </tbody>
            {!!r.sumColumns?.length && (
              <tfoot>
                <tr>
                  <th>Итого · {rows.length}</th>
                  {r.columns.map((c, i) => (
                    <td key={i}>
                      {r.sumColumns?.includes(i)
                        ? reportValue(sum(rows.map((row) => Number(row.values[i]))), c)
                        : ''}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      ) : (
        <Empty text={q || group ? 'Нет совпадений' : 'Нет записей по выбранным условиям'} />
      )}
      {last > 0 && (
        <div className="row end">
          <button
            className="icon"
            aria-label="Назад по таблице"
            disabled={!current}
            onClick={() => move(current - 1)}
          >
            <ChevronLeft />
          </button>
          <small>
            {current + 1} / {last + 1}
          </small>
          <button
            aria-label="Вперёд по таблице"
            disabled={current >= last}
            className="icon"
            onClick={() => move(current + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      {pdf && pdfUrl && (
        <Modal
          title={pdf.name}
          close={() => {
            setPdf(undefined)
            setPdfUrl('')
          }}
        >
          <div className="row">
            <a
              className="icon"
              href={pdfUrl}
              target="_blank"
              rel="noreferrer"
              title="Открыть PDF отдельно"
              aria-label="Открыть PDF отдельно"
            >
              <ExternalLink />
            </a>
            <button
              className="icon"
              onClick={() => download(pdf, pdf.name)}
              title="Скачать PDF"
              aria-label="Скачать PDF"
            >
              <Download />
            </button>
          </div>
          <iframe title={pdf.name} src={pdfUrl} />
        </Modal>
      )}
    </section>
  )
}

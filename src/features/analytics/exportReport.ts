import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import type { Period } from '@/types/Period'
import { download } from '@/shared/lib/download'
import Papa from 'papaparse'
export function exportReport(report: Report, rows: ReportRow[], period: Period) {
  const body = [
    [
      report.first,
      'Подробности',
      ...report.columns.map(
        ([name, type]) => name + (type === 'rub' ? ', ₽' : type === 'percent' ? ', %' : ''),
      ),
    ],
    ...rows.map((r) => [
      r.title,
      r.note,
      ...r.values.map((v) => (typeof v === 'number' ? v.toString().replace('.', ',') : v)),
    ]),
  ]
  const csv = Papa.unparse(body, { delimiter: ';', escapeFormulae: /^[=+@\t\r\n]|^-(?!\d+(,\d+)?$)/ })
  download(
    new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }),
    'basket-' + report.title + '-' + period.from + '-' + period.to + '.csv',
  )
}

import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import type { Period } from '@/types/Period'
import { autoTable } from 'jspdf-autotable'
import { reportValue } from '@/entities/analytics/reportValue'
import { newPdf } from '@/features/pdf/newPdf'
import { palette } from '@/features/pdf/invoice/palette'
import { shortDate } from '@/shared/lib/shortDate'
import { sum } from '@/shared/lib/sum'

export async function buildReportPdf(report: Report, rows: ReportRow[], period: Period) {
  const headers = [
    report.first,
    ...report.columns.map(
      ([name, type]) => name + (type === 'rub' ? ', ₽' : type === 'percent' ? ', %' : ''),
    ),
  ]
  const widths = headers.map((header) => Math.max(22, Math.min(60, header.length * 1.55 + 8)))
  const wide = report.columns.length > 8
  const format: 'a4' | [number, number] = wide
    ? [
        Math.min(
          1400,
          widths.reduce((total, width) => total + width, 28),
        ),
        297,
      ]
    : 'a4'
  const doc = await newPdf(true, report.columns.length > 4 ? 'landscape' : 'portrait', format)
  const title = report.trend ? 'Операции' : report.title
  const periodLabel =
    period.mode === 'Всё время' ? 'Всё время' : shortDate(period.from) + ' — ' + shortDate(period.to)
  doc.setProperties({ title: title + ' · ' + periodLabel })
  doc.setFontSize(18)
  doc.setFont('DejaVu', 'bold')
  doc.setTextColor(palette.ink)
  doc.text(title, 14, 18)
  doc.setFontSize(10)
  doc.setTextColor(palette.purple)
  doc.text(periodLabel, 14, 25)

  const body = rows.map((row) => [
    row.title,
    ...report.columns.map((column, index) => reportValue(row.values[index] ?? '', column)),
  ])
  const foot = report.sumColumns?.length
    ? [
        [
          { content: 'Итого · ' + rows.length },
          ...report.columns.map((column, index) =>
            report.sumColumns?.includes(index)
              ? reportValue(sum(rows.map((row) => Number(row.values[index]))), column)
              : '',
          ),
        ],
      ]
    : undefined
  autoTable(doc, {
    theme: 'plain',
    startY: 32,
    margin: { left: 14, right: 14, top: 16, bottom: 16 },
    rowPageBreak: 'avoid',
    styles: {
      font: 'DejaVu',
      fontStyle: 'normal',
      fontSize: 8,
      cellPadding: 2,
      textColor: palette.ink,
      overflow: 'linebreak',
    },
    headStyles: { fontStyle: 'bold', fillColor: palette.navy, textColor: 255 },
    alternateRowStyles: { fillColor: palette.pale },
    columnStyles: Object.fromEntries(widths.map((cellWidth, index) => [index, { cellWidth }])),
    head: [headers],
    body,
    foot,
    showFoot: foot ? 'lastPage' : 'never',
    footStyles: { fillColor: palette.soft, fontStyle: 'bold', textColor: palette.purple },
  })

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    doc.setFont('DejaVu', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(palette.slate)
    doc.text(title + ' · ' + periodLabel, 14, doc.internal.pageSize.getHeight() - 8)
    doc.text(
      page + ' / ' + pages,
      doc.internal.pageSize.getWidth() - 14,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'right' },
    )
  }

  return new File(
    [doc.output('arraybuffer')],
    'basket-' + report.title + '-' + period.from + '-' + period.to + '.pdf',
    { type: 'application/pdf' },
  )
}

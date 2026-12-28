import type { AnalyticsScope } from '@/types/AnalyticsScope'
import { autoTable } from 'jspdf-autotable'
import { newPdf } from './newPdf'
import { pdfMoney } from './invoice/pdfMoney'
import { drawBrand } from './invoice/drawBrand'
import { palette } from './invoice/palette'
import { putText } from './invoice/putText'
import { shortDate } from '@/shared/lib/shortDate'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { salesReport } from '@/entities/analytics/salesReport'
export async function buildSalesPdf(s: AnalyticsScope) {
  if (!s.sales.length) throw Error('Нет отгрузок за период')
  const doc = await newPdf(true)
  const title = 'Сводка продаж',
    period =
      s.period.mode === 'Всё время'
        ? 'Всё время'
        : shortDate(s.period.from) + ' — ' + shortDate(s.period.to)
  doc.setProperties({ title: title + ' · ' + period })
  drawBrand(doc, 166, 12)
  putText(doc, title, 14, 20, 20, palette.ink, true)
  putText(doc, period, 14, 28, 11, palette.purple, true)
  putText(
    doc,
    'Отгружено   ' + pdfMoney(s.current.gross) + '     /     Выручка   ' + pdfMoney(s.current.revenue),
    14,
    39,
    11,
    palette.ink,
    true,
    'left',
    182,
  )
  putText(
    doc,
    'Покупателей   ' +
      s.salesByClient.size +
      '     ·     Отгрузок   ' +
      s.sales.length +
      '     ·     По актам   ' +
      pdfMoney(s.current.returned),
    14,
    46,
    9,
    palette.slate,
  )
  const rows = salesReport(s, 'Сводка по товарам').rows
  const body = rows.map((row) => [
    String(row.values[8]),
    row.title,
    row.values[1] + ' ' + row.values[2],
    pdfMoney(Number(row.values[0])),
  ])
  const byOrder = s.sales.map((o) => [
    shortDate(shipmentDay(o)!) + '\n№ ' + o.number,
    o.buyer.name + '\n' + o.lines.map((l) => l.name + ' × ' + l.qty + ' ' + l.unit).join('\n'),
    String(o.lines.length),
    pdfMoney(o.total),
  ])
  for (const [index, list] of [body, byOrder].entries()) {
    const y = index
      ? (doc as typeof doc & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10
      : 54
    if (y > 239) doc.addPage()
    autoTable(doc, {
      theme: 'plain',
      startY: y > 239 ? 22 : y,
      margin: { left: 14, right: 14, top: 22, bottom: 22 },
      rowPageBreak: 'avoid',
      styles: {
        font: 'DejaVu',
        fontStyle: 'normal',
        fontSize: 9,
        cellPadding: 2.6,
        textColor: palette.ink,
      },
      headStyles: { fontStyle: 'bold', fillColor: palette.navy, textColor: 255 },
      alternateRowStyles: { fillColor: palette.pale },
      columnStyles: {
        0: { cellWidth: 36 },
        1: { cellWidth: 84 },
        2: { cellWidth: 24, halign: 'right' },
        3: { cellWidth: 38, halign: 'right', fontStyle: 'bold' },
      },
      head: [
        index
          ? ['Отгрузка', 'Клиент и позиции', 'Строк', 'Сумма']
          : ['Артикул', 'Товар', 'Кол-во', 'Сумма'],
      ],
      body: list,
      foot: [[{ content: 'Отгружено за период', colSpan: 3 }, pdfMoney(s.current.gross)]],
      showFoot: 'lastPage',
      footStyles: { fillColor: palette.soft, fontStyle: 'bold', textColor: palette.purple },
    })
  }
  const pages = doc.getNumberOfPages()
  for (let n = 1; n <= pages; n++) {
    doc.setPage(n)
    if (n > 1) putText(doc, title + '   /   ' + period, 14, 15, 10, palette.ink, true)
    putText(
      doc,
      'Выручка учитывает оплаты отгруженного товара. Суммы в таблицах — по накладным.',
      14,
      285,
      8,
      palette.slate,
      false,
      'left',
      154,
    )
    putText(doc, n + ' / ' + pages, 196, 285, 8, palette.slate, true, 'right')
  }
  return new File([doc.output('arraybuffer')], 'Продажи-' + s.period.from + '-' + s.period.to + '.pdf', {
    type: 'application/pdf',
  })
}

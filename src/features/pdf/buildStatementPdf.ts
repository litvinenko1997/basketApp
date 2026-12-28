import { newPdf } from './newPdf'
import type { Invoice } from '@/types/Invoice'
import type { statement } from '@/entities/metrics/statement'
import { balanceLabel } from '@/entities/metrics/balanceLabel'
import { money } from '@/shared/lib/money'
import { autoTable } from 'jspdf-autotable'
import { shortDate } from '@/shared/lib/shortDate'
import { base64 } from '@/shared/lib/base64'
export async function buildStatementPdf(invoice: Invoice, report: ReturnType<typeof statement>) {
  const doc = await newPdf(true),
    seller = invoice.seller,
    buyer = invoice.buyer
  if (!seller || !buyer) throw Error('Проверьте реквизиты сторон')
  const title = 'Акт сверки взаиморасчётов'
  doc.setProperties({ title: title + ' № ' + invoice.number })
  doc.setFont('DejaVu', 'bold').setFontSize(18).setTextColor('#17223e').text(title, 14, 20)
  doc.setTextColor('#5941d9').setFontSize(15).text('basket', 196, 20, { align: 'right' })
  doc.setFontSize(10).text('№ ' + invoice.number + '   от ' + shortDate(invoice.date), 14, 29)
  doc
    .setFont('DejaVu', 'normal')
    .setTextColor('#485478')
    .text(invoice.period ?? '', 196, 29, { align: 'right' })
  const parties = [
    [
      seller.company || seller.agent || '________________',
      seller.inn ? 'ИНН ' + seller.inn : '',
      seller.address,
      seller.phone,
    ],
    [
      buyer.name,
      buyer.inn ? 'ИНН ' + buyer.inn : '',
      buyer.outlet !== buyer.name ? buyer.outlet : '',
      buyer.address,
    ],
  ]
  autoTable(doc, {
    startY: 36,
    theme: 'plain',
    margin: { left: 14, right: 14, top: 16, bottom: 22 },
    styles: { font: 'DejaVu', fontStyle: 'normal', fontSize: 9, textColor: '#253150', cellPadding: 2.5 },
    headStyles: { fontStyle: 'bold', fillColor: '#f2f4fb', textColor: '#506185', fontSize: 8 },
    columnStyles: { 0: { cellWidth: 91 }, 1: { cellWidth: 91 } },
    head: [['ПОСТАВЩИК', 'ПОКУПАТЕЛЬ']],
    body: [parties.map((items) => items.filter(Boolean).join('\n'))],
  })
  const table = doc as typeof doc & { lastAutoTable: { finalY: number } }
  let start = table.lastAutoTable.finalY + 5
  if (start > 228) {
    doc.addPage()
    start = 18
  }
  autoTable(doc, {
    startY: start,
    theme: 'plain',
    margin: { left: 14, right: 14, top: 16, bottom: 22 },
    rowPageBreak: 'avoid',
    styles: {
      font: 'DejaVu',
      fontStyle: 'normal',
      fontSize: 8.4,
      cellPadding: 2.7,
      textColor: '#182442',
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: { fillColor: '#263457', fontStyle: 'bold', textColor: 255, fontSize: 8 },
    alternateRowStyles: { fillColor: '#f6f8fc' },
    columnStyles: {
      0: { cellWidth: 25 },
      1: { cellWidth: 64 },
      2: { cellWidth: 31, halign: 'right' },
      3: { cellWidth: 31, halign: 'right' },
      4: { cellWidth: 31, halign: 'right', fontStyle: 'bold' },
    },
    head: [
      [
        'Дата',
        'Операция и документ',
        ...['Дебет', 'Кредит', 'Сальдо'].map((c) => ({
          content: c + ', ₽',
          styles: { halign: 'right' as const },
        })),
      ],
    ],
    body: [
      ['', 'Сальдо на начало', '', '', money(report.opening)],
      ...report.rows.map((r) => [
        shortDate(r.date),
        r.title,
        r.amount > 0 ? money(r.amount) : '—',
        r.amount < 0 ? money(-r.amount) : '—',
        money(r.balance),
      ]),
    ],
    foot: [['', 'Итого за период', money(report.debit), money(report.credit), money(report.closing)]],
    showFoot: 'lastPage',
    footStyles: {
      fontStyle: 'bold',
      fillColor: '#eeeaff',
      textColor: '#4937c6',
      halign: 'right',
      fontSize: 8.4,
    },
  })
  let y = table.lastAutoTable.finalY + 8
  if (y > 207) {
    doc.addPage()
    y = 22
  }
  doc
    .setTextColor('#576688')
    .setFont('DejaVu', 'normal')
    .setFontSize(8.3)
    .text(
      'Дебет увеличивает долг покупателя. Кредит уменьшает его. Отрицательное сальдо — в пользу покупателя.',
      14,
      y,
    )
  if (report.estimated) {
    y += 5
    doc.text(
      'В старых документах без даты платежа использована дата отгрузки или создания заявки.',
      14,
      y,
    )
  }
  y += 6
  doc.setFillColor('#f2f0ff').roundedRect(14, y, 182, 17, 2, 2, 'F')
  doc
    .setFont('DejaVu', 'bold')
    .setTextColor('#4333bc')
    .setFontSize(10)
    .text(
      (invoice.range ? 'На ' + shortDate(invoice.range.to) + '   ' : '') + balanceLabel(report.closing),
      18,
      y + 10.5,
    )
  doc.setFontSize(12).text(money(Math.abs(report.closing)), 192, y + 10.5, { align: 'right' })
  y += 30
  for (const [i, name] of [seller.agent, buyer.contact].entries()) {
    const x = 14 + i * 95
    doc
      .setFontSize(9)
      .setTextColor('#1e2d4d')
      .setFont('DejaVu', 'bold')
      .text(i ? 'От покупателя' : 'От поставщика', x, y)
    doc.setFont('DejaVu', 'normal').setFontSize(8.8)
    if (name) doc.text(String(doc.splitTextToSize(name, 85)[0]), x, y + 6)
    doc.setDrawColor('#8b98b8').line(x, y + 17, x + 85, y + 17)
    doc
      .setFontSize(8)
      .setTextColor('#566684')
      .text('Подпись, расшифровка и дата', x, y + 22)
  }
  const pages = doc.getNumberOfPages()
  for (let n = 1; n <= pages; n++) {
    doc.setPage(n).setDrawColor('#d2d8e6').line(14, 280, 196, 280)
    doc
      .setTextColor('#516184')
      .setFont('DejaVu', 'normal')
      .setFontSize(8)
      .text('Акт сверки № ' + invoice.number + '    /    ' + (invoice.period ?? ''), 14, 286)
    doc.text('Стр. ' + n + ' из ' + pages, 196, 286, { align: 'right' })
  }
  return base64(new Uint8Array(doc.output('arraybuffer')))
}

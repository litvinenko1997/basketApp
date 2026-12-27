import type { PdfInput } from '@/types/PdfInput'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { base64 } from '@/shared/lib/base64'
import { autoTable } from 'jspdf-autotable'
import { jsPDF } from 'jspdf'
import fontUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url'
export async function buildInvoicePdf(input: PdfInput) {
  const font = await fetch(fontUrl)
  if (!font.ok) throw Error('Шрифт PDF недоступен. Обновите приложение при подключении к сети.')
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true })
  doc.addFileToVFS('DejaVuSans.ttf', base64(new Uint8Array(await font.arrayBuffer())))
  doc.addFont('DejaVuSans.ttf', 'DejaVu', 'normal')
  doc.setFont('DejaVu', 'normal')
  doc.setProperties({ title: input.title })
  doc.setFillColor(91, 66, 225).roundedRect(14, 13, 31, 10, 2, 2, 'F')
  doc.setTextColor(255, 255, 255).setFontSize(15).text('basket', 20.5, 20)
  doc.setTextColor(86, 94, 119).setFontSize(10).text(shortDate(input.date), 196, 20, { align: 'right' })
  doc.setTextColor(27, 30, 55).setFontSize(17).text(input.title, 14, 35)
  const { seller, buyer } = input
  let y = 44
  for (const text of [
    'Поставщик: ' +
      [
        seller.company || '___________________',
        seller.inn && 'ИНН ' + seller.inn,
        seller.address,
        seller.details,
      ]
        .filter(Boolean)
        .join(' · '),
    'Представитель: ' +
      [seller.agent || '___________________', seller.position, seller.phone].filter(Boolean).join(' · '),
    'Покупатель: ' +
      [buyer.name, buyer.inn && 'ИНН ' + buyer.inn, buyer.outlet, buyer.address, buyer.phone]
        .filter(Boolean)
        .join(' · '),
    input.payment,
  ]) {
    const lines: string[] = doc.setFontSize(9.5).splitTextToSize(text, 180)
    for (const line of lines) {
      if (y > 270) {
        doc.addPage()
        y = 17
      }
      doc.text(line, 14, y)
      y += 5
    }
    y += 1
  }
  autoTable(doc, {
    startY: y + 2,
    margin: { left: 14, right: 14, top: 15, bottom: 22 },
    theme: 'plain',
    styles: {
      font: 'DejaVu',
      fontStyle: 'normal',
      fontSize: 8,
      cellPadding: 2.1,
      overflow: 'linebreak',
      textColor: [31, 37, 62],
    },
    headStyles: { fontStyle: 'normal', fillColor: [92, 68, 218], textColor: 255 },
    alternateRowStyles: { fillColor: [245, 245, 251] },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 50 },
      2: { cellWidth: 14 },
      3: { cellWidth: 16 },
      4: { cellWidth: 23 },
      5: { cellWidth: 15 },
      6: { cellWidth: 15 },
      7: { cellWidth: 27, halign: 'right' },
    },
    head: [['Артикул', 'Наименование', 'Ед.', 'Кол-во', 'Цена', 'НДС', 'Скид.', 'Сумма']],
    body: input.rows.map((l) => [
      l.sku,
      l.name +
        (l.expires
          ? '\nГоден до ' + shortDate(l.expires)
          : l.shelfDays
            ? '\nСрок хранения: ' + l.shelfDays + ' дн.'
            : ''),
      l.unit,
      String(l.qty),
      money(l.priceAtOrder),
      l.vat + '%',
      l.discount + '%',
      money(l.lineTotal),
    ]),
  })
  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 11
  if (y > 248) {
    doc.addPage()
    y = 20
  }
  doc
    .setFont('DejaVu', 'normal')
    .setTextColor(45, 34, 120)
    .setFontSize(13)
    .text('Итого: ' + money(input.total), 196, y, { align: 'right' })
  doc.setFontSize(9).setTextColor(54, 58, 81)
  y += 10
  if (input.comment) {
    const comments: string[] = doc.splitTextToSize(input.comment, 180)
    for (const line of comments) {
      if (y > 265) {
        doc.addPage()
        y = 18
      }
      doc.text(line, 14, y)
      y += 5
    }
  }
  if (y > 258) {
    doc.addPage()
    y = 18
  }
  doc.text('Передал ____________________', 14, y + 11).text('Принял ____________________', 125, y + 11)
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc
      .setFont('DejaVu', 'normal')
      .setFontSize(8)
      .setTextColor(112, 114, 142)
      .text('basket   /   ' + input.title, 14, 286)
      .text(i + ' / ' + pages, 196, 286, { align: 'right' })
  }
  return base64(new Uint8Array(doc.output('arraybuffer')))
}

import type { Order } from '@/types/Order'
import { productionRows } from '@/entities/orders/productionRows'
import { newPdf } from '@/features/pdf/newPdf'
import { shortDate } from '@/shared/lib/shortDate'
import { autoTable } from 'jspdf-autotable'
export async function buildProductionPdf(date: string, orders: Order[], openOnly: boolean) {
  const rows = productionRows(orders)
  if (!rows.length) throw Error('Нет заказов для сводки')
  const doc = await newPdf()
  const title = 'План производства · ' + shortDate(date)
  doc.setProperties({ title })
  doc.setFillColor(100, 71, 235).roundedRect(14, 13, 31, 10, 2, 2, 'F')
  doc.setTextColor(255, 255, 255).setFontSize(15).text('basket', 20.5, 20)
  doc
    .setTextColor(99, 99, 130)
    .setFontSize(10)
    .text(openOnly ? 'Осталось отгрузить' : 'Все заказы на дату', 196, 20, { align: 'right' })
  doc.setTextColor(29, 32, 55).setFontSize(17).text(title, 14, 35)
  doc
    .setFontSize(10)
    .setTextColor(73, 78, 100)
    .text(
      'Клиентов: ' +
        new Set(orders.map((o) => o.clientId)).size +
        '     /     Заявок: ' +
        orders.length +
        '     /     Товаров: ' +
        rows.length,
      14,
      44,
    )
  const totals = new Map<string, number>()
  for (const row of rows) totals.set(row.unit, (totals.get(row.unit) ?? 0) + row.qty)
  autoTable(doc, {
    startY: 51,
    margin: { left: 14, right: 14, top: 15, bottom: 22 },
    theme: 'plain',
    rowPageBreak: 'avoid',
    styles: {
      font: 'DejaVu',
      fontStyle: 'normal',
      fontSize: 10,
      cellPadding: 3.3,
      overflow: 'linebreak',
      textColor: [31, 37, 62],
    },
    headStyles: { fontStyle: 'normal', fillColor: [92, 68, 218], textColor: 255 },
    alternateRowStyles: { fillColor: [245, 245, 251] },
    columnStyles: {
      0: { cellWidth: 13 },
      1: { cellWidth: 31 },
      2: { cellWidth: 70 },
      3: { cellWidth: 22 },
      4: { cellWidth: 28 },
      5: { cellWidth: 18 },
    },
    head: [['№', 'Артикул', 'Наименование', 'Заявок', 'Кол-во', 'Ед.']],
    body: rows.map((r, i) => [String(i + 1), r.sku, r.name, String(r.orders), String(r.qty), r.unit]),
    foot: [...totals].map(([unit, qty]) => [
      { content: 'Итого · ' + unit, colSpan: 4 },
      String(qty),
      unit,
    ]),
    showFoot: 'lastPage',
    footStyles: { fillColor: [232, 228, 255], textColor: [60, 46, 135], fontStyle: 'normal' },
  })
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc
      .setFont('DejaVu', 'normal')
      .setFontSize(8)
      .setTextColor(112, 114, 142)
      .text('basket   /   ' + title, 14, 286)
      .text(i + ' / ' + pages, 196, 286, { align: 'right' })
  }
  return new File([doc.output('arraybuffer')], 'План-' + date + (openOnly ? '-остаток' : '') + '.pdf', {
    type: 'application/pdf',
  })
}

import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import { palette } from './palette'
import { putText } from './putText'
import { rule } from './rule'
import { drawBrand } from './drawBrand'
import { invoiceStatus } from './invoiceStatus'
import { shortDate } from '@/shared/lib/shortDate'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export function drawInvoiceHeader(page: InvoiceCanvas) {
  const { doc, input } = page
  drawBrand(doc, 166, 12.5)
  putText(doc, input.title, 14, 20, 21, palette.ink, true, 'left', 145)
  const planned = input.kind === 'order' && !shipmentDay(input.order)
  const date = shortDate(input.date)
  const sub = '№ ' + input.number + (planned ? '    /    План на ' + date : '    от ' + date)
  putText(doc, sub, 14, 28.6, 11.3, palette.purple, true, 'left', 122)
  const status = invoiceStatus(input)
  const paid = status === 'Оплачено' || status === 'Расчёт закрыт' || status === 'Предоплата получена'
  const color = paid ? palette.green : palette.purple
  const w = Math.min(56, doc.setFont('DejaVu', 'bold').setFontSize(8.7).getTextWidth(status) + 11.2)
  doc.setFillColor(paid ? palette.mint : palette.soft).roundedRect(196 - w, 23.1, w, 8, 2, 2, 'F')
  doc.setFillColor(color).circle(196 - w + 4, 27, 0.88, 'F')
  putText(doc, status, 196 - w + 6.7, 28.15, 8.7, color, true, 'left', w - 9.9)
  rule(doc, 35)
  page.y = 39
}

import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import { rule } from './rule'
import { putText } from './putText'
import { palette } from './palette'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { shortDate } from '@/shared/lib/shortDate'
export function ensureRoom(page: InvoiceCanvas, height: number) {
  if (page.y + height <= 274) return false
  const { doc, input } = page
  doc.addPage()
  putText(doc, input.title + ' № ' + input.number, 14, 15, 10.5, palette.ink, true, 'left', 112)
  const prefix = input.kind === 'order' && !shipmentDay(input.order) ? 'План на ' : 'от '
  putText(doc, prefix + shortDate(input.date), 196, 15, 9, palette.slate, false, 'right', 63)
  rule(doc, 19)
  page.y = 24
  return true
}

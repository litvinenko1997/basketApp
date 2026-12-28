import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import type { Line } from '@/types/Line'
import { putText } from './putText'
import { palette } from './palette'
import { pdfMoney } from './pdfMoney'
export function drawItemValues(
  { doc, y }: InvoiceCanvas,
  number: number,
  line: Line,
  longUnit: boolean,
) {
  const at = y + 4.93
  const qty = String(line.qty) + ' ' + line.unit
  putText(doc, String(number), 19.1, at, 8.75, palette.muted, false, 'center', 7.9)
  if (!longUnit) putText(doc, qty, 110, at, 9.4, palette.ink, true, 'right', 21)
  putText(doc, pdfMoney(line.priceAtOrder, false), 134, at, 9.35, palette.ink, false, 'right', 21.2)
  putText(
    doc,
    line.discount ? line.discount.toLocaleString('ru-RU') + '%' : '—',
    151.6,
    at,
    9.15,
    line.discount ? palette.purple : palette.muted,
    false,
    'right',
    15,
  )
  putText(doc, line.vat.toLocaleString('ru-RU') + '%', 165.4, at, 9, palette.slate, false, 'right', 11.7)
  putText(doc, pdfMoney(line.lineTotal, false), 192.9, at, 9.6, palette.ink, true, 'right', 25.3)
}

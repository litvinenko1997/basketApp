import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import type { PrintLine } from '@/types/PrintLine'
import { ensureRoom } from './ensureRoom'
import { printRow } from './printRow'
import { putText } from './putText'
import { palette } from './palette'
export function drawNote(page: InvoiceCanvas, label: string, rows: PrintLine[], remaining: number) {
  const { doc } = page
  ensureRoom(page, Math.min(rows.length, 3) * 4.35 + 2)
  for (const [i, row] of rows.entries()) {
    const next = ensureRoom(page, remaining <= 76 ? remaining : row.height)
    if (!i || next) putText(doc, label, 14, page.y + 3.06, 8.85, palette.muted, true, 'left', 36.5)
    page.y = printRow(doc, row, 54, page.y, 141.5)
    remaining -= row.height
  }
  page.y += 2
}

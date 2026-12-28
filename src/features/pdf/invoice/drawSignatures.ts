import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import type { signatureBlock } from './signatureBlock'
import { printRow } from './printRow'
import { ensureRoom } from './ensureRoom'
import { putText } from './putText'
import { rule } from './rule'
import { palette } from './palette'
export function drawSignatures(page: InvoiceCanvas, block: ReturnType<typeof signatureBlock>) {
  const { doc } = page
  const { columns, h, height } = block
  ensureRoom(page, Math.min(height, 248))
  page.y = Math.max(page.y, 272 - height)
  rule(doc, page.y)
  page.y += 5
  for (const [i, step] of h.entries()) {
    ensureRoom(page, step + (i === h.length - 1 ? 18 : 0))
    for (const [k, col] of columns.entries()) if (col[i]) printRow(doc, col[i], 14 + 95 * k, page.y, 86)
    page.y += step
  }
  for (const x of [14, 109]) {
    rule(doc, page.y + 12, x, x + 53, '#8E9BB0')
    rule(doc, page.y + 12, x + 60, x + 87, '#8E9BB0')
    putText(doc, 'Подпись', x, page.y + 16.7, 8, palette.muted)
    putText(doc, 'Дата', x + 60, page.y + 16.7, 8, palette.muted)
  }
}

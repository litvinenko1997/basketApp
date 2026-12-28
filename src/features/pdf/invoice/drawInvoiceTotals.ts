import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import type { InvoiceTotals } from '@/types/InvoiceTotals'
import { drawAmountBox } from './drawAmountBox'
import { putText } from './putText'
import { palette } from './palette'
import { rule } from './rule'
export function drawInvoiceTotals(
  page: InvoiceCanvas,
  totals: InvoiceTotals,
  facts: string[][],
  h: number,
) {
  const { doc } = page
  drawAmountBox(page, totals)
  for (const [index, [k, v]] of facts.entries()) {
    const y = page.y + index * 6 + 4.4
    putText(doc, k, 14, y, 8.9, palette.muted, false, 'left', 33.5)
    putText(doc, v, 50, y, 9.1, palette.ink, index === 0, 'left', 51)
  }
  page.y += h + 4
  rule(doc, page.y)
  page.y += 4
}

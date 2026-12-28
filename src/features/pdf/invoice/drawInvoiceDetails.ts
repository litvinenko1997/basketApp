import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import type { InvoiceGroup } from '@/types/InvoiceGroup'
import { invoiceNotes } from './invoiceNotes'
import { printLines } from './printLines'
import { palette } from './palette'
import { lineHeight } from './lineHeight'
import { invoiceTotals } from './invoiceTotals'
import { invoiceTerms } from './invoiceTerms'
import { signatureBlock } from './signatureBlock'
import { drawInvoiceTotals } from './drawInvoiceTotals'
import { drawNote } from './drawNote'
import { drawSignatures } from './drawSignatures'
import { ensureRoom } from './ensureRoom'
export function drawInvoiceDetails(page: InvoiceCanvas, groups: InvoiceGroup[]) {
  const { doc, input } = page
  const notes = invoiceNotes(input, groups).map(([label, content]) => ({
    label,
    rows: printLines(doc, content, 141.5, 9.2, false, palette.ink, 4.35),
  }))
  const totals = invoiceTotals(input),
    facts = invoiceTerms(input)
  const linesHeight = Math.max(15 + totals.items.length * 6, 6 * facts.length + 1)
  const signatures = signatureBlock(page)
  const notesHeight = notes.reduce((sum, n) => sum + lineHeight(n.rows) + 2, 0)
  const required = linesHeight + 8 + notesHeight + signatures.height
  // Держим расчёт и подписи вместе. Для особо длинных текстов оставляем место под начало расшифровки.
  ensureRoom(page, required <= 249 ? required : linesHeight + 24)
  drawInvoiceTotals(page, totals, facts, linesHeight)
  let remaining = notesHeight + signatures.height
  for (const { label, rows } of notes) {
    if (remaining <= 110) ensureRoom(page, remaining)
    drawNote(page, label, rows, remaining)
    remaining -= lineHeight(rows) + 2
  }
  drawSignatures(page, signatures)
}

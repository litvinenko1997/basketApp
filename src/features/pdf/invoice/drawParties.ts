import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import { palette } from './palette'
import { printLines } from './printLines'
import { printRow } from './printRow'
import { ensureRoom } from './ensureRoom'
export function drawParties(page: InvoiceCanvas) {
  const {
    doc,
    input: { seller: s, buyer: b },
  } = page
  const parties = [
    [
      'ПОСТАВЩИК',
      s.company || s.agent || '________________________',
      s.inn ? 'ИНН ' + s.inn : '',
      s.address ?? '',
    ],
    ['ПОКУПАТЕЛЬ', b.name, b.inn ? 'ИНН ' + b.inn : '', b.outlet !== b.name ? b.outlet : '', b.address],
  ]
  const columns = parties.map(([label, name, ...data]) => [
    ...printLines(doc, label, 86, 8.1, true, palette.muted, 5.7),
    ...printLines(doc, name, 86, 11.2, true, palette.ink, 5.4),
    ...data.flatMap((item) => printLines(doc, item, 86, 9.2, false, palette.slate, 4.35)),
  ])
  const count = Math.max(...columns.map((c) => c.length))
  for (let i = 0; i < count; i++) {
    const h = Math.max(...columns.map((col) => col[i]?.height ?? 0))
    ensureRoom(page, h)
    for (const [k, col] of columns.entries()) if (col[i]) printRow(doc, col[i], 14 + 95 * k, page.y, 86)
    page.y += h
  }
  page.y += 4
}

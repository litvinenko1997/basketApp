import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import { printLines } from './printLines'
import { palette } from './palette'
export function signatureBlock(page: InvoiceCanvas) {
  const {
    doc,
    input: { seller: s, buyer: b },
  } = page
  const act = page.input.kind === 'return'
  const parties = [
    [act ? 'Принял от покупателя' : 'Отпустил', s.agent, s.position, s.phone],
    [act ? 'Вернул поставщику' : 'Получил', b.contact, '', b.phone],
  ]
  const columns = parties.map(([label, person, position, phone]) => [
    ...printLines(doc, label ?? '', 86, 10.1, true, palette.ink, 6.1),
    ...printLines(doc, person ?? '', 86, 9.5, false, palette.ink, 4.65),
    ...printLines(
      doc,
      [position, phone].filter(Boolean).join('   ·   '),
      86,
      8.7,
      false,
      palette.muted,
      4.2,
    ),
  ])
  const count = Math.max(...columns.map((c) => c.length))
  const h = Array.from({ length: count }, (_, i) => Math.max(...columns.map((c) => c[i]?.height ?? 0)))
  const height = h.reduce((a, b) => a + b, 0) + 24
  return { height, h, columns }
}

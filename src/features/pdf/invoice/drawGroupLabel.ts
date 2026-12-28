import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import type { InvoiceGroup } from '@/types/InvoiceGroup'
import { palette } from './palette'
import { putText } from './putText'
export function drawGroupLabel(page: InvoiceCanvas, group: InvoiceGroup, cont: boolean) {
  if (!group.caption) return
  const { doc, y } = page
  doc.setFillColor(palette.soft).rect(14, y, 182, 8.6, 'F')
  putText(
    doc,
    group.caption + (cont ? '  ·  продолжение' : ''),
    17,
    y + 5.45,
    8.7,
    palette.purple,
    true,
    'left',
    group.note ? 76 : 173,
  )
  if (group.note) putText(doc, group.note, 192.9, y + 5.45, 8.3, palette.ink, false, 'right', 97)
  page.y += 8.6
}

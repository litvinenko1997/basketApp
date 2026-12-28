import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import { rule } from './rule'
import { putText } from './putText'
import { palette } from './palette'
import { shortDate } from '@/shared/lib/shortDate'
export function drawFooter({ doc, input }: InvoiceCanvas) {
  const pages = doc.getNumberOfPages()
  for (let n = 1; n <= pages; n++) {
    doc.setPage(n)
    rule(doc, 281)
    putText(
      doc,
      input.title + ' № ' + input.number + '   /   ' + shortDate(input.date),
      14,
      287,
      8,
      palette.muted,
      false,
      'left',
      140,
    )
    putText(doc, 'Стр. ' + n + ' из ' + pages, 196, 287, 8, palette.slate, true, 'right')
  }
}

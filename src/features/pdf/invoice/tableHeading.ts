import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import { palette } from './palette'
import { putText } from './putText'
export function tableHeading(page: InvoiceCanvas) {
  const { doc, y } = page
  doc.setFillColor(palette.navy).roundedRect(14, y, 182, 9.6, 1.3, 1.3, 'F')
  putText(doc, '№', 19.1, y + 5.88, 8.35, palette.white, true, 'center')
  putText(doc, 'Товар и артикул', 25, y + 5.88, 8.35, palette.white, true)
  const labels = ['Кол-во', 'Цена, ₽', 'Скидка', 'НДС', 'Сумма, ₽']
  const edges = [110, 134, 151.6, 165.4, 192.9]
  for (const [i, name] of labels.entries())
    putText(doc, name, edges[i], y + 5.88, 8.35, palette.white, true, 'right')
  page.y += 9.6
}

import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import type { InvoiceGroup } from '@/types/InvoiceGroup'
import { printLines } from './printLines'
import { printRow } from './printRow'
import { itemSubtitle } from './itemSubtitle'
import { tableHeading } from './tableHeading'
import { palette } from './palette'
import { ensureRoom } from './ensureRoom'
import { putText } from './putText'
import { drawGroupLabel } from './drawGroupLabel'
import { drawItemValues } from './drawItemValues'
import { rule } from './rule'
export function drawGoods(page: InvoiceCanvas, groups: InvoiceGroup[]) {
  const { doc } = page
  let number = 0
  for (const group of groups) {
    for (const [index, line] of group.lines.entries()) {
      const detail = [
        ...printLines(doc, line.name, 61, 9.65, true, palette.ink, 4.7),
        ...printLines(doc, itemSubtitle(line), 61, 8.05, false, palette.muted, 3.8),
      ]
      const qty = printLines(doc, String(line.qty) + ' ' + line.unit, 21, 9.4, true)
      const longUnit = qty.length > 1
      const count = Math.max(1, detail.length, longUnit ? qty.length : 0)
      const steps = Array.from({ length: count }, (_, i) =>
        Math.max(detail[i]?.height ?? 0, longUnit ? (qty[i]?.height ?? 0) : 0),
      )
      const height = Math.max(11.6, steps.reduce((n, h) => n + h, 0) + 3.1)
      const need =
        (height > 230 ? 28 : height) + (!number ? 9.6 : 0) + (group.caption && !index ? 8.6 : 0)
      const fresh = ensureRoom(page, need)
      if (!number || fresh) tableHeading(page)
      if (!index || fresh) drawGroupLabel(page, group, index > 0)
      number++
      let offset = 0
      while (offset < count) {
        let row = 0,
          stop = offset
        while (stop < count) {
          const h = steps[stop]
          if (page.y + row + h + 3.1 > 274) break
          row += h
          stop++
        }
        if (stop === offset) {
          ensureRoom(page, 24)
          tableHeading(page)
          drawGroupLabel(page, group, true)
          continue
        }
        const h = Math.max(row + 3.1, 11.6)
        if (number % 2 === 0) doc.setFillColor('#F7F9FC').rect(14, page.y, 182, h, 'F')
        if (offset === 0) drawItemValues(page, number, line, longUnit)
        let y = page.y + 1.75
        for (let i = offset; i < stop; i++) {
          if (detail[i]) printRow(doc, detail[i], 25, y, 61)
          if (longUnit && qty[i])
            putText(doc, qty[i].text, 110, y + 3.15, 9.4, palette.ink, true, 'right', 21)
          y += steps[i]
        }
        page.y += h
        rule(doc, page.y)
        offset = stop
        if (offset < count) {
          ensureRoom(page, 24)
          tableHeading(page)
          drawGroupLabel(page, group, true)
        }
      }
    }
  }
  page.y += 4
}

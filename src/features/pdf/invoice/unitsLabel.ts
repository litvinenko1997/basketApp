import type { InvoiceGroup } from '@/types/InvoiceGroup'
export function unitsLabel(groups: InvoiceGroup[]) {
  const qty = new Map<string, number>()
  let count = 0
  for (const g of groups)
    for (const l of g.lines) {
      count++
      qty.set(l.unit, (qty.get(l.unit) ?? 0) + l.qty)
    }
  return [
    'Позиций — ' + count,
    ...Array.from(qty, ([unit, number]) => number.toLocaleString('ru-RU') + ' ' + unit),
  ].join('    ·    ')
}

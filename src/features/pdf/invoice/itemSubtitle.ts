import type { Line } from '@/types/Line'
import { shortDate } from '@/shared/lib/shortDate'
export function itemSubtitle(line: Line) {
  const details = [
    line.sku && 'Арт. ' + line.sku,
    line.pack > 1 && 'уп. ' + line.pack + ' ' + line.unit,

    line.expires
      ? 'годен до ' + shortDate(line.expires)
      : line.shelfDays
        ? 'срок хранения ' + line.shelfDays + ' дн.'
        : '',
  ]
  const extra = details.pop()
  const values = details.filter(Boolean).join('   ·   ')
  if (line.produced)
    return [values, ['Изг. ' + shortDate(line.produced), extra].filter(Boolean).join(' · ')]
      .filter(Boolean)
      .join('\n')
  return [values, extra].filter(Boolean).join('   ·   ')
}

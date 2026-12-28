import type { ReportColumn } from '@/types/ReportColumn'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
export function reportValue(value: string | number, column: ReportColumn) {
  if (typeof value === 'number')
    return column[1] === 'rub'
      ? money(value)
      : value.toLocaleString('ru-RU') + (column[1] === 'percent' ? '%' : '')
  return !value ? '—' : column[1] === 'date' ? shortDate(value) : value
}

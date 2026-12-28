import type { ClientSheet } from '@/types/ClientSheet'
import { columnRole } from './columnRole'
export function detectTable(sheet: ClientSheet) {
  let score = -1,
    header = 0
  for (const [i, row] of sheet.rows.slice(0, 80).entries()) {
    const roles = new Set(row.values.filter(Boolean).map(columnRole))
    roles.delete('extra')
    const points =
      roles.size +
      (roles.has('name') || roles.has('outlet') ? 10 : 0) +
      (roles.has('address') || roles.has('street') ? 3 : 0) +
      (roles.has('phone') ? 3 : 0)
    if (points > score) {
      score = points
      header = i
    }
  }
  return { score, header }
}

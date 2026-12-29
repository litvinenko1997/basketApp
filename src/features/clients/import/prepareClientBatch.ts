import type { ClientSheet } from '@/types/ClientSheet'
import type { ClientColumns } from '@/types/ClientColumns'
import type { Client } from '@/types/Client'
import type { ClientBatch } from '@/types/ClientBatch'
import { clientKeys } from '@/entities/clients/clientKeys'
import { parseClientRow } from './parseClientRow'
export function prepareClientBatch(
  file: string,
  sheet: ClientSheet,
  header: number,
  fields: ClientColumns,
  existing: Client[],
  today: string,
): ClientBatch {
  const result: ClientBatch = { clients: [], errors: [], duplicates: 0, warnings: [] }
  if (!fields.includes('name') && !fields.includes('outlet')) return result
  const keys = new Set(existing.flatMap(clientKeys))
  for (const row of sheet.rows.slice(header + 1)) {
    try {
      const item = parseClientRow(file, sheet, header, fields, row, today)
      if (!item) {
        result.errors.push({ row: row.number, reason: 'Нет названия или служебная строка' })
        continue
      }
      const ids = clientKeys(item.client)
      if (ids.some((id) => keys.has(id))) {
        result.duplicates++
        result.errors.push({
          row: row.number,
          reason: 'Совпадение · ' + item.client.name + ' · ' + item.client.address,
        })
        continue
      }
      ids.forEach((id) => keys.add(id))
      result.clients.push(item.client)
      if (item.warning) result.warnings.push(row.number)
    } catch {
      result.errors.push({ row: row.number, reason: 'Не удалось разобрать значения' })
    }
  }
  return result
}

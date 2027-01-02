import { db } from '@/shared/db/db'
import type { Trash } from '@/shared/db/journal'
import type { Backup } from '@/types/Backup'
export async function keepDeleted(before: Backup, after: Backup, change: Trash['change']) {
  const rows: Trash['rows'] = []
  for (const table of ['clients', 'orders', 'returns', 'products', 'invoices'] as const) {
    const remaining = new Map(after[table].map((row) => [row.id, row] as const))
    for (const row of before[table]) {
      const next = remaining.get(row.id)
      if (JSON.stringify(next) !== JSON.stringify(row))
        rows.push({ table, before: row, after: next ? JSON.stringify(next) : undefined })
    }
  }
  if (!rows.length) return
  const label = {
    client: 'Клиент',
    order: 'Заявка',
    return: 'Возврат',
    product: 'Товар',
    invoice: 'Накладная',
    summary: 'Сводка',
    statement: 'Акт',
  }[change.kind]
  const item = rows.find((r) => r.before.id === change.id)?.before
  const title = label + ' · ' + (item ? ('name' in item ? item.name : item.number) : change.id)
  await db.trash.add({ id: crypto.randomUUID(), time: Date.now(), title, change, rows })
}

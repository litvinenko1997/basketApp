import { db } from '@/shared/db/db'
import { day } from '@/shared/lib/day'
export async function markReturnDelivered(id: string) {
  const record = await db.returns.get(id)
  if (!record || record.deliveryMode !== 'standalone' || !record.deliveryDate || record.deliveredOn)
    throw Error('Отдельная доставка возврата не найдена')
  await db.transaction('rw', [db.returns], async () => {
    const current = await db.returns.get(id)
    if (JSON.stringify(current) !== JSON.stringify(record))
      throw Error('Акт уже изменён. Откройте его заново.')
    await db.returns.put({ ...record, deliveredOn: day() })
  })
}

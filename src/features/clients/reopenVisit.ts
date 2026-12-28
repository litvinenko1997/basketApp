import { db } from '@/shared/db/db'
export async function reopenVisit(id: string, at: string) {
  await db.transaction('rw', db.clients, async () => {
    const c = await db.clients.get(id)
    const entry = c?.activities.find((a) => a.at === at && a.deliveryDate && !a.postponedTo)
    if (!c || !entry) throw Error('Пропуск уже отменён')
    await db.clients.update(id, {
      activities: c.activities.map((a) =>
        a === entry
          ? {
              ...a,
              result: 'Пропуск отменён · ' + a.deliveryDate?.split('-').reverse().join('.'),
              visitDate: undefined,
              deliveryDate: undefined,
              event: 'stage' as const,
            }
          : a,
      ),
    })
  })
}

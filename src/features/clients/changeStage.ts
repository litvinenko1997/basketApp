import { db } from '@/shared/db/db'
import type { Client } from '@/types/Client'
import { clientStages } from '@/entities/clients/clientStages'
export async function changeStage(c: Client, stage: string) {
  if (!clientStages.includes(stage) || stage === c.stage) return
  await db.transaction('rw', db.clients, async () => {
    const current = await db.clients.get(c.id)
    if (!current || current.stage !== c.stage)
      throw Error('Карточка изменилась. Выберите статус заново.')
    await db.clients.update(c.id, {
      stage,
      activities: [
        {
          stage,
          event: 'stage',
          at: new Date().toISOString(),
          result: 'Смена статуса · ' + current.stage + ' → ' + stage,
        },
        ...current.activities,
      ],
    })
  })
}

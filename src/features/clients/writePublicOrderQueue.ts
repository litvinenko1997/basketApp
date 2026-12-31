import { z } from 'zod'
import { ClientOrderRequest } from '@/types/ClientOrderRequest'
import { readPublicOrderQueue } from './readPublicOrderQueue'
import { writePublicFile } from './writePublicFile'
import { readGithubClientAccounts } from './readGithubClientAccounts'

/**
 * Записывает заявку в очередь публичного репо.
 * publicToken берётся из client-accounts.json — его добавляет админ при настройке.
 */
export async function writePublicOrderQueue(
  requests: z.infer<typeof ClientOrderRequest>[],
  deletedIds: string[] = [],
): Promise<void> {
  const database = await readGithubClientAccounts()
  const token = database.publicToken
  if (!token)
    throw Error(
      'Администратор не настроил публичный токен для приёма заявок. Обратитесь к администратору.',
    )
  // Merge с текущей очередью чтобы не затереть чужие заявки
  for (let attempt = 0; attempt < 3; attempt++) {
    const queue = await readPublicOrderQueue()
    const currentIds = new Set(queue.requests.map((r) => r.id))
    const mergedRequests = [
      ...queue.requests,
      ...requests.filter((r) => !currentIds.has(r.id)),
    ]
    const mergedDeletedIds = [...new Set([...(queue.deletedIds ?? []), ...deletedIds])]
    try {
      await writePublicFile(
        'client-order-requests.json',
        { requests: mergedRequests, deletedIds: mergedDeletedIds },
        token,
        'basket · заявка клиента',
      )
      return
    } catch (err) {
      if (attempt === 2) throw err
      // 409 Conflict — повторим
    }
  }
}

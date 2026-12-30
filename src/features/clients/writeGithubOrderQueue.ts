import { z } from 'zod'
import { getDevice } from '@/shared/db/getDevice'
import { githubRequest } from '@/features/sync/githubRequest'
import { remoteSha } from '@/features/sync/remoteSha'
import { base64 } from '@/shared/lib/base64'
import { readGithubOrderQueue } from './readGithubOrderQueue'
import { ClientOrderRequest } from '@/types/ClientOrderRequest'

export async function writeGithubOrderQueue(
  requests: z.infer<typeof ClientOrderRequest>[],
  deletedIds: string[] = [],
) {
  const device = await getDevice()
  if (!device.token) throw Error('Для заявок через GitHub нужен Fine-grained PAT в профиле')
  for (let attempt = 0; attempt < 3; attempt++) {
    const queue = await readGithubOrderQueue()
    const currentIds = new Set(queue.requests.map((request) => request.id))
    const mergedRequests = [
      ...queue.requests,
      ...requests.filter((request) => !currentIds.has(request.id)),
    ]
    const mergedDeletedIds = [...new Set([...(queue.deletedIds ?? []), ...deletedIds])]
    const content = base64(
      new TextEncoder().encode(
        JSON.stringify({ requests: mergedRequests, deletedIds: mergedDeletedIds }, null, 2) + '\n',
      ),
    )
    const sha = await remoteSha(device, 'client-order-requests.json')
    const response = await githubRequest(
      device,
      '/contents/' + device.github.path + '/client-order-requests.json',
      'PUT',
      JSON.stringify({
        message: 'basket · заявка клиента',
        branch: device.github.branch,
        content,
        sha: sha || undefined,
      }),
    )
    if (response.ok) return
  }
  throw Error('Не удалось обновить общую JSON-очередь заявок')
}

import { z } from 'zod'
import { getDevice } from '@/shared/db/getDevice'
import { githubRequest } from '@/features/sync/githubRequest'
import { remoteSha } from '@/features/sync/remoteSha'
import { base64 } from '@/shared/lib/base64'
import { ClientOrderRequest } from '@/types/ClientOrderRequest'

export async function replaceGithubOrderQueue(
  requests: z.infer<typeof ClientOrderRequest>[],
  deletedIds: string[] = [],
) {
  const device = await getDevice()
  if (!device.token) throw Error('Для заявок через GitHub нужен Fine-grained PAT в профиле')
  const sha = await remoteSha(device, 'client-order-requests.json')
  const content = base64(
    new TextEncoder().encode(JSON.stringify({ requests, deletedIds }, null, 2) + '\n'),
  )
  await githubRequest(
    device,
    '/contents/' + device.github.path + '/client-order-requests.json',
    'PUT',
    JSON.stringify({
      message: 'basket · очередь заявок',
      branch: device.github.branch,
      content,
      sha: sha || undefined,
    }),
  )
}

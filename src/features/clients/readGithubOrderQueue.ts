import { getDevice } from '@/shared/db/getDevice'
import { githubRequest } from '@/features/sync/githubRequest'
import { remoteSha } from '@/features/sync/remoteSha'
import { ClientOrderRequestDatabase } from '@/types/ClientOrderRequest'

export async function readGithubOrderQueue() {
  const device = await getDevice()
  if (!device.token) throw Error('Для заявок через GitHub нужен Fine-grained PAT в профиле')
  const file =
    '/contents/' +
    device.github.path +
    '/client-order-requests.json?ref=' +
    encodeURIComponent(device.github.branch)
  const response = await githubRequest(device, file, 'GET', undefined, true)
  if (response.status === 404) return { requests: [], deletedIds: [], sha: '' }
  let value: unknown
  try {
    value = await response.json()
  } catch {
    throw Error('JSON-очередь заявок на GitHub повреждена')
  }
  const parsed = ClientOrderRequestDatabase.safeParse(value)
  if (!parsed.success) throw Error('JSON-очередь заявок на GitHub имеет неверный формат')
  const sha = await remoteSha(device, 'client-order-requests.json')
  return { ...parsed.data, sha }
}

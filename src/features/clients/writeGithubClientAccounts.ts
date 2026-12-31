import { z } from 'zod'
import { getDevice } from '@/shared/db/getDevice'
import { githubRequest } from '@/features/sync/githubRequest'
import { remoteSha } from '@/features/sync/remoteSha'
import { base64 } from '@/shared/lib/base64'
import { UserAccount } from '@/types/UserAccount'

export async function writeGithubClientAccounts(users: z.infer<typeof UserAccount>[]) {
  const device = await getDevice()
  if (!device.token) throw Error('Для входов клиентов нужен Fine-grained PAT в профиле')
  const publicDevice = {
    ...device,
    github: {
      ...device.github,
      repo: 'basketApp',
      path: 'public',
    },
  }
  const sha = await remoteSha(publicDevice, 'client-accounts.json')
  const content = base64(
    new TextEncoder().encode(JSON.stringify({ users }, null, 2) + '\n'),
  )
  const response = await githubRequest(
    publicDevice,
    '/contents/' + publicDevice.github.path + '/client-accounts.json',
    'PUT',
    JSON.stringify({
      message: 'basket · учётные записи клиентов',
      branch: publicDevice.github.branch,
      content,
      sha: sha || undefined,
    }),
  )
  if (!response.ok)
    throw Error(
      'GitHub не разрешил обновить public/client-accounts.json. Добавьте репозиторий basketApp в Repository access и разрешите Contents → Read and write.',
    )
}

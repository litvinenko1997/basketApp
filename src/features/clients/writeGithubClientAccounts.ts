import { z } from 'zod'
import { getDevice } from '@/shared/db/getDevice'
import { githubRequest } from '@/features/sync/githubRequest'
import { remoteSha } from '@/features/sync/remoteSha'
import { base64 } from '@/shared/lib/base64'
import { UserAccount, UserDatabase } from '@/types/UserAccount'

export async function writeGithubClientAccounts(
  users: z.infer<typeof UserAccount>[],
  publicToken?: string,
) {
  const device = await getDevice()
  if (!device.token) throw Error('Для публикации тестовой JSON-базы нужен Fine-grained PAT в профиле')
  const publicDevice = {
    ...device,
    github: {
      ...device.github,
      repo: 'basketApp',
      path: 'public',
    },
  }
  const sha = await remoteSha(publicDevice, 'client-accounts.json')

  // Сохраняем publicToken: если передан явно — используем его,
  // иначе берём текущий из device (или пустую строку)
  const tokenToSave = publicToken !== undefined ? publicToken : (device.publicToken || undefined)

  const database: z.infer<typeof UserDatabase> = { users }
  if (tokenToSave) database.publicToken = tokenToSave

  const content = base64(
    new TextEncoder().encode(JSON.stringify(database, null, 2) + '\n'),
  )
  await githubRequest(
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
}

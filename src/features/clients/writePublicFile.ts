import { base64 } from '@/shared/lib/base64'
import { getPublicFileSha } from './getPublicFileSha'

const PUBLIC_OWNER = 'litvinenko1997'
const PUBLIC_REPO = 'basketApp'
const PUBLIC_BRANCH = 'main'
const PUBLIC_PATH = 'public'

/**
 * Записывает JSON-файл в публичный репо basketApp/public.
 * Требует publicToken с правами Contents: write на basketApp.
 */
export async function writePublicFile(
  filename: string,
  data: unknown,
  token: string,
  message = 'basket · обновление',
): Promise<void> {
  if (!token) throw Error('Для отправки заявок нужен токен доступа к публичному репо')
  const content = base64(new TextEncoder().encode(JSON.stringify(data, null, 2) + '\n'))
  const sha = await getPublicFileSha(filename, token)

  const response = await fetch(
    `https://api.github.com/repos/${PUBLIC_OWNER}/${PUBLIC_REPO}/contents/${PUBLIC_PATH}/${filename}`,
    {
      method: 'PUT',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message,
        branch: PUBLIC_BRANCH,
        content,
        sha: sha || undefined,
      }),
    },
  )
  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw Error(
      `Не удалось записать ${filename} в публичный репо (${response.status}): ${text.slice(0, 200)}`,
    )
  }
}

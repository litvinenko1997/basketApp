const PUBLIC_OWNER = 'litvinenko1997'
const PUBLIC_REPO = 'basketApp'
const PUBLIC_BRANCH = 'main'
const PUBLIC_PATH = 'public'

/** Получает SHA файла в публичном репо basketApp/public для PUT-запроса. */
export async function getPublicFileSha(filename: string, token: string): Promise<string> {
  const response = await fetch(
    `https://api.github.com/repos/${PUBLIC_OWNER}/${PUBLIC_REPO}/contents/${PUBLIC_PATH}/${filename}?ref=${PUBLIC_BRANCH}`,
    {
      headers: {
        Accept: 'application/vnd.github.object+json',
        Authorization: 'Bearer ' + token,
      },
      cache: 'no-store',
    },
  )
  if (response.status === 404) return ''
  if (!response.ok) return ''
  const result: unknown = await response.json()
  if (result && typeof result === 'object' && 'sha' in result && typeof result.sha === 'string')
    return result.sha
  return ''
}

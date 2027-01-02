import { portalFetch } from '@/features/clients/portalFetch'
import { adminLogin } from '@/types/UserAccount'
export async function adminApi(input: Record<string, string>) {
  const response = await portalFetch(false, '/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, login: adminLogin }),
  })
  const result = await response.json().catch(() => ({}))
  if (response.status === 428) return null
  if (!response.ok || typeof result.session !== 'string' || !result.session.startsWith('adm_'))
    throw Error(result.error || 'Не удалось проверить вход администратора')
  return { session: result.session as string, backup: result.backup === true }
}

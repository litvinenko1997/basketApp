import { db } from '@/shared/db/db'
import { day } from '@/shared/lib/day'
import type { Workspace } from '@/types/Workspace'
export async function getCart(): Promise<Workspace> {
  const value = await db.settings.get('workspace')
  return value?.id === 'workspace'
    ? value
    : { id: 'workspace', clientId: '', date: day(), days: 0, lines: [], discount: 0, comment: '' }
}

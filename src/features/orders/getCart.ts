import { newWorkspace } from '@/features/orders/newWorkspace'
import { db } from '@/shared/db/db'
import type { Workspace } from '@/types/Workspace'
export async function getCart(): Promise<Workspace> {
  const value = await db.settings.get('workspace')
  return value?.id === 'workspace' && (value.lines.length || value.comment) ? value : newWorkspace()
}

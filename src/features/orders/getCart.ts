import { newWorkspace } from '@/features/orders/newWorkspace'
import { db } from '@/shared/db/db'
import type { Workspace } from '@/types/Workspace'
export async function getCart(): Promise<Workspace> {
  const value = await db.settings.get('workspace')
  if (value?.id !== 'workspace' || (!value.lines.length && !value.comment)) return newWorkspace()
  const cart = { ...value }
  delete cart.includedReturnIds
  return cart
}

import type { Workspace } from '@/types/Workspace'
import { day } from '@/shared/lib/day'
export function newWorkspace(): Workspace {
  return {
    id: 'workspace',
    clientId: '',
    date: day(1),
    days: 0,
    term: 'При получении',
    lines: [],
    discount: 0,
    comment: '',
  }
}

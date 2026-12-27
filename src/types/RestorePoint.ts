import type { Backup } from '@/types/Backup'
export interface RestorePoint {
  id: 'restore-point'
  snapshot: Backup
}

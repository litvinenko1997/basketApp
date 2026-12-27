import type { Backup } from '@/types/Backup'
export type Data = Pick<
  Backup,
  'clients' | 'orders' | 'products' | 'returns' | 'settings' | 'syncLogs'
> & { today: string; online: boolean }

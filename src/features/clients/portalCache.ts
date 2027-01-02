import Dexie from 'dexie'
import type { ClientPortalData } from '@/types/ClientDatabase'
import type { ReturnResolution } from '@/types/ReturnResolution'

export type PortalDraft = {
  note?: string
  selected: Record<string, number>
  deliveryAddressId: string
  editingRequestId: string
  repeatEnd: string
  repeatStep: number
  repeatWeekdays: boolean
  seriesScope: 'only' | 'following'
  linkedOrderId?: string
  returningOrderId: string
  returnQuantities: Record<string, number>
  returnReason: string
  returnResolution: ReturnResolution
  returnComment: string
}
export const cache = new Dexie('basket-portal-v1')
cache.version(1).stores({ history: '', drafts: '', attempts: '' })
export const historyCache = cache.table<ClientPortalData, string>('history')
export const draftCache = cache.table<PortalDraft, string>('drafts')
export const attempts = cache.table<
  { body: string; nonce: string; queued?: boolean; error?: string; created?: number },
  string
>('attempts')

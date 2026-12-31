import type { GitSettings } from '@/types/GitSettings'
import type { Removal } from './Removal'
export interface Device {
  pending?: Removal[]
  id: 'device'
  github: GitSettings
  token: string
  /** Fine-grained PAT с правами write только на публичный репо basketApp — для отправки заявок клиентами */
  publicToken: string
  automatic: boolean
  lastDay: string
  salt: string
  digest: string
  initialized: boolean
  lastRemote: string
}

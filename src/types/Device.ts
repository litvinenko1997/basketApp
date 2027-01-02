import type { GitSettings } from '@/types/GitSettings'
import type { Removal } from './Removal'
export interface Device {
  pending?: Removal[]
  id: 'device'
  github: GitSettings
  token: string
  portalKey?: string
  adminSession?: string
  automatic: boolean
  lastDay: string
  salt: string
  digest: string
  initialized: boolean
  lastRemote: string
}

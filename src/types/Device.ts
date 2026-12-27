import type { GitSettings } from '@/types/GitSettings'
export interface Device {
  id: 'device'
  github: GitSettings
  token: string
  automatic: boolean
  lastDay: string
  salt: string
  digest: string
  initialized: boolean
  lastRemote: string
}

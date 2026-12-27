import type { Settings } from '@/types/Settings'
import type { Client } from '@/types/Client'
export function minimumFor(profile: Settings, client?: Client) {
  return client?.minimumOrder ?? profile.minimumOrder ?? 0
}

import type { Client } from '@/types/Client'
export function clientTitle(c: Client) {
  return [c.name, c.name === c.outlet ? '' : c.outlet, c.address || c.locality]
    .filter(Boolean)
    .join(' · ')
}

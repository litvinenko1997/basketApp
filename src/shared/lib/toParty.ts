import type { Client } from '@/types/Client'
import type { Party } from '@/types/Party'
export function toParty({ name, address, inn, outlet, phone, contact }: Client): Party {
  return { name, address, inn, outlet, phone, contact }
}

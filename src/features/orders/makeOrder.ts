import type { Cart } from '@/types/Cart'
import type { Order } from '@/types/Order'
import type { Client } from '@/types/Client'
import type { Settings } from '@/types/Settings'
import type { Status } from '@/types/Status'
import { toParty } from '@/shared/lib/toParty'
import { sum } from '@/shared/lib/sum'
export function makeOrder(
  cart: Cart,
  client: Client,
  settings: Settings,
  status: Status,
  previous?: Order,
): Order {
  const id = previous?.id ?? crypto.randomUUID()
  return {
    ...cart,
    id,
    number: previous?.number ?? 'З-' + id.slice(0, 6).toUpperCase(),
    created: previous?.created ?? new Date().toISOString(),
    seller: settings,
    buyer: toParty(client),
    total: sum(cart.lines.map((l) => l.lineTotal)),
    paid: 0,
    status,
  }
}

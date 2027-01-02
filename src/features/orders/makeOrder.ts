import type { Cart } from '@/types/Cart'
import type { Order } from '@/types/Order'
import type { Client } from '@/types/Client'
import type { Settings } from '@/types/Settings'
import type { Status } from '@/types/Status'
import { toParty } from '@/shared/lib/toParty'
import { sum } from '@/shared/lib/sum'
import { day } from '@/shared/lib/day'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export function makeOrder(
  cart: Cart,
  client: Client,
  settings: Settings,
  status: Status,
  previous?: Order,
): Order {
  const id = previous?.id ?? crypto.randomUUID()
  const { agent, company, phone, address, position, inn, details } = settings
  const adjustment = previous?.adjustment ?? 0
  return {
    ...cart,
    ...(previous?.clientId === client.id
      ? {
          note: previous.note,
          proof: previous.proof,
          repeat: previous.repeat,
          invoiceRestored: previous.invoiceRestored,
          invoiceDeleted: previous.invoiceDeleted,
        }
      : {}),
    includedReturnIds: previous?.includedReturnIds,
    id,
    number: previous?.number ?? 'З-' + id.slice(0, 6).toUpperCase(),
    created: previous?.created ?? new Date().toISOString(),
    createdOn: previous?.createdOn ?? (previous ? day(0, new Date(previous.created)) : day()),
    shippedOn: previous ? shipmentDay(previous) : null,
    seller: previous?.seller ?? {
      id: 'profile',
      agent,
      company,
      phone,
      address,
      position,
      inn,
      details,
    },
    buyer: previous?.clientId === client.id ? previous.buyer : toParty(client),
    total: sum([...cart.lines.map((l) => l.lineTotal), -adjustment]),
    paid: previous?.paid ?? 0,
    adjustment,
    refunded: previous?.refunded ?? 0,
    returnCredit: previous?.returnCredit ?? 0,
    status,
  }
}

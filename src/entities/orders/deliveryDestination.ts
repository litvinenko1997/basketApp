import type { Client } from '@/types/Client'
import type { Order } from '@/types/Order'
import { clientMapPoint } from '@/features/clients/clientMapPoint'
export function deliveryDestination(order: Order, client?: Client) {
  const address = order.buyer.address.trim() || client?.address.trim() || ''
  const key = address.toLowerCase().replace(/\s+/g, ' ')
  const main = client?.address.trim().toLowerCase().replace(/\s+/g, ' ')
  const extra = client?.addresses?.find(
    (a) => a.address.trim().toLowerCase().replace(/\s+/g, ' ') === key,
  )
  const point = clientMapPoint((key === main ? client?.gps : extra?.gps) ?? '', '')
  return { address, gps: point ? point.latitude + ',' + point.longitude : '', point }
}

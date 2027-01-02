import type { Client } from '@/types/Client'
import type { Order } from '@/types/Order'
import type { Stop } from './planVisits'
import { deliveryDestination } from '@/entities/orders/deliveryDestination'
export function deliveryStops(orders: Order[], clients: Map<string, Client>) {
  const stops = new Map<string, Stop>(),
    keys = new Map<string, string>()
  for (const order of orders) {
    const client = clients.get(order.clientId)
    const { address, gps, point } = deliveryDestination(order, client)
    keys.set(order.id, gps)
    if (!point) continue
    const stop: Stop = stops.get(gps) ?? { ...point, gps, orders: [] }
    stop.orders.push({
      hours: client?.hours,
      id: order.id,
      number: order.number,
      name: client?.name ?? order.buyer.name,
      address,
    })
    stops.set(gps, stop)
  }
  return { stops: Array.from(stops.values()), keys }
}

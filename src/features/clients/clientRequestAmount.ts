import { clientOrderAmount } from '@/shared/lib/clientOrderAmount'
import type { ClientOrderItem } from '@/types/ClientOrderRequest'
import type { Product } from '@/types/Product'

export function clientRequestAmount(items: ClientOrderItem[], products: Product[]) {
  return clientOrderAmount(
    items.map(({ productId, qty }) => ({
      qty,
      price: products.find((product) => product.id === productId)?.price ?? 0,
    })),
  )
}

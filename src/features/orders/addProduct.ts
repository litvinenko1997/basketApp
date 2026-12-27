import type { Product } from '@/types/Product'
import type { Line } from '@/types/Line'
import { snapshotLine } from '@/entities/orders/snapshotLine'
import { repriceLine } from '@/entities/orders/repriceLine'
export function addProduct(lines: Line[], product: Product, discount: number) {
  const existing = lines.find((l) => l.productId === product.id)
  if (!existing) return [...lines, snapshotLine(product, product.pack, discount)]
  return lines.map((l) => (l === existing ? repriceLine(l, l.qty + l.pack, discount) : l))
}

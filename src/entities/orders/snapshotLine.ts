import type { Product } from '@/types/Product'
import type { Line } from '@/types/Line'
import { round } from '@/shared/lib/round'
export function snapshotLine(product: Product, qty = product.pack, discount = 0): Line {
  return {
    productId: product.id,
    category: product.category,
    sku: product.sku,
    name: product.name,
    unit: product.unit,
    pack: product.pack,
    priceAtOrder: product.price,
    vat: product.vat,
    qty,
    discount,
    lineTotal: round((product.price * qty * (100 - discount)) / 100),
  }
}

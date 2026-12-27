import type { Product } from '@/types/Product'
import { db } from '@/shared/db/db'
import { checkReservedProduct } from '@/features/catalog/checkReservedProduct'
export async function deleteProduct(product: Product) {
  await db.transaction('rw', [db.products, db.orders], async () => {
    await checkReservedProduct(product)
    await db.products.delete(product.id)
  })
}

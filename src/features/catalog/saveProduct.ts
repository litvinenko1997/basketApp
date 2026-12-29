import { checkReservedProduct } from './checkReservedProduct'
import { Product } from '@/types/Product'
import { db } from '@/shared/db/db'
export async function saveProduct(input: Product, previous?: Product) {
  const p = Product.parse(input)
  if (p.expires && p.produced && p.expires < p.produced)
    throw Error('Срок годности раньше даты производства')
  await db.transaction('rw', [db.products, db.orders], async () => {
    const current = await db.products.get(p.id)
    if (previous && JSON.stringify(current) !== JSON.stringify(previous))
      throw Error('Товар или остаток уже изменился. Откройте карточку заново.')
    if (current) await checkReservedProduct(current, p)
    const duplicate = await db.products
      .filter(
        (x) =>
          x.id !== p.id &&
          ((!!p.sku && p.sku.toLowerCase() === x.sku.toLowerCase()) ||
            (!!p.barcode && p.barcode === x.barcode)),
      )
      .first()
    if (duplicate) throw Error('Артикул или штрихкод уже используется')
    await db.products.put(p)
  })
}

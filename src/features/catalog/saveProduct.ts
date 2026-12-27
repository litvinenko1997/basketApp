import { Product } from '@/types/Product'
import { db } from '@/shared/db/db'
export async function saveProduct(input: Product) {
  const p = Product.parse(input)
  if (p.expires && p.produced && p.expires < p.produced)
    throw Error('Срок годности раньше даты производства')
  await db.transaction('rw', db.products, async () => {
    const duplicate = await db.products
      .filter(
        (x) =>
          x.id !== p.id &&
          (p.sku.toLowerCase() === x.sku.toLowerCase() || (!!p.barcode && p.barcode === x.barcode)),
      )
      .first()
    if (duplicate) throw Error('Артикул или штрихкод уже используется')
    await db.products.put(p)
  })
}

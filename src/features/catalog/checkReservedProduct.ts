import type { Product } from '@/types/Product'
import { db } from '@/shared/db/db'
import { posted } from '@/entities/orders/posted'
import { isOpen } from '@/entities/orders/isOpen'
export async function checkReservedProduct(current: Product, next?: Product) {
  if (
    next &&
    current.stockMode === next.stockMode &&
    current.unit === next.unit &&
    current.pack === next.pack
  )
    return
  const reserved = await db.orders
    .filter((o) => posted(o) && isOpen(o) && o.lines.some((l) => l.productId === current.id))
    .first()
  if (reserved)
    throw Error(
      'Товар в заявке № ' +
        reserved.number +
        '. До отгрузки сохраните единицу, упаковку и режим учёта. Чтобы убрать товар из продажи, снимите флажок активности.',
    )
}

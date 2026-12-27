import type { Product } from '@/types/Product'
import { getCart } from '@/features/orders/getCart'
import { addProduct } from '@/features/orders/addProduct'
import { db } from '@/shared/db/db'
export async function addToCart(p: Product) {
  await db.transaction('rw', db.settings, async () => {
    const cart = await getCart()
    if (!p.active || (p.produced && p.produced > cart.date) || (p.expires && p.expires < cart.date))
      throw Error('Товар недоступен на дату заказа')
    const lines = addProduct(cart.lines, p, cart.discount)
    if (p.stockMode === 'tracked' && lines.some((l) => l.productId === p.id && l.qty > p.stock))
      throw Error('Остаток меньше выбранного количества')
    await db.settings.put({ ...cart, lines })
  })
}

import type { Order } from '@/types/Order'
import type { Cart } from '@/types/Cart'
import type { Client } from '@/types/Client'
import type { Settings } from '@/types/Settings'
import { makeOrder } from '@/features/orders/makeOrder'
import { saveOrder } from '@/features/orders/saveOrder'
import { db } from '@/shared/db/db'
import { navigate } from '@/shared/lib/navigate'
export async function submitCart(
  cart: Cart,
  client: Client | undefined,
  settings: Settings,
  draft: boolean,
  previous?: Order,
) {
  if (!client) throw Error('Выберите клиента')
  if (!cart.lines.length) throw Error('Добавьте товары из каталога')
  const order = makeOrder(cart, client, settings, draft ? 'Черновик' : 'Подтверждён', previous)
  await saveOrder(order, previous)
  if (!previous) await db.settings.delete('workspace')
  navigate('orders/' + order.id)
}

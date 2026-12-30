import type { Order } from '@/types/Order'
import type { Cart } from '@/types/Cart'
import type { Client } from '@/types/Client'
import type { Settings } from '@/types/Settings'
import { makeOrder } from '@/features/orders/makeOrder'
import { saveOrder } from '@/features/orders/saveOrder'

import { navigate } from '@/shared/lib/navigate'
import { saveSeries } from './saveSeries'
export async function submitCart(
  cart: Cart,
  client: Client | undefined,
  settings: Settings,
  draft: boolean,
  previous?: Order,
  dates: string[] = [],
  repeatStep = 1,
  repeatUntil = '',
  repeatWeekdays = false,
) {
  if (!client) throw Error('Выберите клиента')
  if (!cart.lines.length) throw Error('Добавьте товары из каталога')
  if (dates.length && !previous) {
    const first = await saveSeries(
      cart,
      client,
      settings,
      dates,
      draft,
      repeatStep,
      repeatUntil || dates.at(-1) || '',
      repeatWeekdays,
    )
    navigate('orders/' + first.id)
    return
  }
  const order = makeOrder(cart, client, settings, draft ? 'Черновик' : 'Подтверждён', previous)
  await saveOrder(order, previous, 'edit')

  navigate('orders/' + order.id)
}

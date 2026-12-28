import type { Order } from '@/types/Order'
import { db } from '@/shared/db/db'
import { day } from '@/shared/lib/day'
import { getCart } from '@/features/orders/getCart'
import { snapshotLine } from '@/entities/orders/snapshotLine'
import { paymentTerm } from '@/entities/orders/paymentTerm'
import { navigate } from '@/shared/lib/navigate'
import { notify } from '@/shared/lib/notify'
export async function repeatOrder(order: Order) {
  const [client, cart, products] = await Promise.all([
    db.clients.get(order.clientId),
    getCart(),
    db.products.bulkGet(order.lines.map((l) => l.productId)),
  ])
  if (!client) throw Error('Клиент не найден')
  const date = day(1)
  const lines = order.lines.flatMap((l, i) => {
    const p = products[i]
    if (
      !p?.active ||
      (p.expires && p.expires < date) ||
      (p.produced && p.produced > date) ||
      p.unit !== l.unit ||
      l.qty % p.pack !== 0 ||
      (p.stockMode === 'tracked' && p.stock < l.qty)
    )
      return []
    return [snapshotLine(p, l.qty, order.discount)]
  })
  if (!lines.length)
    throw Error('Позиции недоступны на завтра. Проверьте остатки, упаковку и сроки годности.')
  const skipped = order.lines.filter((l) => !lines.some((v) => v.productId === l.productId))
  if (
    (cart.lines.length || cart.comment || skipped.length) &&
    !confirm(
      [
        skipped.length ? 'Недоступны: ' + skipped.map((l) => l.name).join(', ') : '',
        cart.lines.length || cart.comment ? 'Текущий черновик будет заменён.' : '',
        'Создать новый черновик по актуальным ценам?',
      ]
        .filter(Boolean)
        .join('\n'),
    )
  )
    return
  await db.settings.put({
    id: 'workspace',
    clientId: client.id,
    date,
    comment: '',
    days: client.days,
    term: paymentTerm(client),
    lines,
    discount: order.discount,
  })
  navigate('orders/new')
  notify('Цены обновлены. Проверьте состав и скидку.')
}

import type { Order } from '@/types/Order'
import { saveOrder } from '@/features/orders/saveOrder'
export async function markPaid(o: Order, amount: number) {
  if (!Number.isFinite(amount) || amount < 0 || amount > o.total)
    throw Error('Введите сумму от нуля до суммы заказа')
  await saveOrder(
    {
      ...o,
      paid: amount,
      status: amount === o.total ? 'Оплачен' : amount > 0 ? 'Частично оплачен' : 'Отгружен',
    },
    o,
  )
}

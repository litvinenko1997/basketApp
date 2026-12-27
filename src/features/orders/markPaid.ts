import type { Order } from '@/types/Order'
import { sum } from '@/shared/lib/sum'
import { saveOrder } from '@/features/orders/saveOrder'
export async function markPaid(o: Order, amount: number) {
  const payable = sum([o.total, -(o.refunded ?? 0)])
  if (!Number.isFinite(amount) || amount < 0 || amount > payable)
    throw Error('Введите сумму от нуля до суммы заказа')
  await saveOrder(
    {
      ...o,
      paid: amount,
      status: amount === payable ? 'Оплачен' : amount > 0 ? 'Частично оплачен' : 'Отгружен',
    },
    o,
    'payment',
  )
}

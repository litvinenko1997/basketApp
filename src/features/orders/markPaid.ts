import { balance } from '@/entities/orders/balance'
import type { Order } from '@/types/Order'
import { sum } from '@/shared/lib/sum'
import { saveOrder } from '@/features/orders/saveOrder'
export async function markPaid(o: Order, amount: number, split?: Parameters<typeof saveOrder>[3]) {
  const payable = Math.max(o.paid, sum([o.paid, balance(o)]))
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
    split,
  )
}

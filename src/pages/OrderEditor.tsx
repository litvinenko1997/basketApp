import { useData } from '@/shared/db/useData'
import { useLiveQuery } from 'dexie-react-hooks'
import { getCart } from '@/features/orders/getCart'
import { CartEditor } from '@/features/orders/CartEditor'
import { Empty } from '@/shared/ui/Empty'
export function OrderEditor({ edit, param }: { edit: boolean; param?: string }) {
  const { clients, orders } = useData(),
    cart = useLiveQuery(getCart, [])
  const previous = edit ? orders.find((o) => o.id === param) : undefined
  const client = !edit && clients.find((c) => c.id === param)
  if (edit && previous?.status !== 'Черновик') return <Empty text="Черновик не найден" />
  if (!cart) return null
  const init = previous
    ? {
        clientId: previous.clientId,
        days: previous.days,
        discount: previous.discount,
        lines: previous.lines,
        comment: previous.comment,
        date: previous.date,
      }
    : client
      ? { ...cart, clientId: client.id, days: client.days }
      : cart
  return <CartEditor initial={init} previous={previous} />
}

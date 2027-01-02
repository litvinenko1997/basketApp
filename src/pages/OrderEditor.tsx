import { useState, useEffect } from 'react'
import { newWorkspace } from '@/features/orders/newWorkspace'
import { useData } from '@/shared/db/useData'
import type { Workspace } from '@/types/Workspace'
import { getCart } from '@/features/orders/getCart'
import { CartEditor } from '@/features/orders/CartEditor'
import { Empty } from '@/shared/ui/Empty'
import { editable } from '@/entities/orders/editable'
import { paymentTerm } from '@/entities/orders/paymentTerm'
export function OrderEditor({
  edit,
  param,
  delivery,
}: {
  edit: boolean
  param?: string
  delivery?: string
}) {
  const { clients, orders, today } = useData()
  const [cart, load] = useState<Workspace>(),
    [failed, fail] = useState(false)
  useEffect(() => {
    void getCart()
      .then(load)
      .catch(() => fail(true))
  }, [])
  const [reset, clear] = useState(false)
  const previous = edit ? orders.find((o) => o.id === param) : undefined
  const client = !edit && clients.find((c) => c.id === param)
  if (edit && (!previous || !editable(previous, today)))
    return <Empty text="Заявку можно изменить только в день создания" />
  if (failed) return <Empty text="Не удалось загрузить черновик. Откройте заявку заново." />
  if (!cart) return null
  if (
    !reset &&
    client &&
    cart.clientId &&
    client.id !== cart.clientId &&
    (cart.lines.length || cart.comment)
  )
    return (
      <section className="panel stack editor">
        <h2>Есть незавершённый заказ</h2>
        <p>
          {clients.find((c) => c.id === cart.clientId)?.name ?? 'Другой клиент'} · позиций{' '}
          {cart.lines.length}. Можно сохранить его в черновики или начать заново для клиента «
          {client.name}».
        </p>
        <div className="row wrap">
          <a className="btn primary" href="#/orders/new">
            Продолжить черновик
          </a>
          <button
            onClick={() => {
              if (confirm('Очистить текущий черновик и создать новый заказ?')) clear(true)
            }}
          >
            Начать заново
          </button>
        </div>
      </section>
    )
  const init = previous
    ? {
        clientId: previous.clientId,
        term: paymentTerm(previous),
        days: previous.days,
        discount: previous.discount,
        lines: previous.lines,
        comment: previous.comment,
        date: previous.date,
      }
    : {
        ...(reset ? newWorkspace() : cart),
        ...(delivery && /^\d{4}-\d{2}-\d{2}$/.test(delivery) ? { date: delivery } : {}),
        ...(client
          ? {
              ...((reset || !cart.lines.length) && { discount: client.personalDiscount ?? 0 }),
              clientId: client.id,
              days: client.days,
              term: paymentTerm(client),
            }
          : {}),
      }
  return <CartEditor initial={init} previous={previous} />
}

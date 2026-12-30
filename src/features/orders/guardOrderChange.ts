import type { Order } from '@/types/Order'
import type { OrderAction } from '@/types/OrderAction'
import { posted } from '@/entities/orders/posted'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { editable } from '@/entities/orders/editable'
import { day } from '@/shared/lib/day'
export function guardOrderChange(order: Order, previous: Order | undefined, action: OrderAction) {
  if (!previous) {
    if (
      action !== 'edit' ||
      order.shippedOn ||
      (order.createdOn !== undefined && order.createdOn !== day()) ||
      order.paid ||
      !['Черновик', 'Подтверждён'].includes(order.status)
    )
      throw Error('Проверьте новую заявку')
    return
  }
  if (
    previous.id !== order.id ||
    order.number !== previous.number ||
    previous.created !== order.created ||
    (previous.createdOn && order.createdOn !== previous.createdOn) ||
    previous.status === 'Отменён'
  )
    throw Error('Заявка недоступна для изменения')
  if (action === 'edit' && !editable(previous))
    throw Error('Состав и дату заявки можно менять только в день создания')
  if (action === 'edit') {
    if (
      (!!shipmentDay(previous) && order.date !== previous.date) ||
      order.paid !== previous.paid ||
      shipmentDay(previous) !== shipmentDay(order) ||
      (posted(previous) && !posted(order)) ||
      ((previous.paid > 0 || shipmentDay(previous)) && previous.clientId !== order.clientId)
    )
      throw Error('Нельзя изменить клиента после оплаты или отгрузки')
    return
  }
  if (
    previous.date !== order.date ||
    previous.clientId !== order.clientId ||
    order.total !== previous.total ||
    JSON.stringify(order.lines) !== JSON.stringify(previous.lines) ||
    previous.days !== order.days ||
    previous.term !== order.term ||
    previous.comment !== order.comment ||
    previous.discount !== order.discount
  )
    throw Error('Параметры заявки изменились. Откройте её заново.')
  if (action === 'ship' && (!posted(previous) || shipmentDay(previous) || order.shippedOn !== day()))
    throw Error('Отгрузка этой заявки недоступна')
  if (action === 'payment' && !posted(previous)) throw Error('Сначала подтвердите заказ')
  if (action === 'confirm' && (previous.status !== 'Черновик' || order.status !== 'Подтверждён'))
    throw Error('Заказ уже подтверждён')
  if (action === 'cancel' && (previous.paid || shipmentDay(previous) || order.status !== 'Отменён'))
    throw Error('Отгруженный или оплаченный заказ нельзя отменить')
  if (action === 'cancel' && !order.cancellationReason?.trim())
    throw Error('Укажите причину отмены заявки')
}

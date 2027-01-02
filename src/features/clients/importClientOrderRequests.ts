import { round } from '@/shared/lib/round'
import type { Data } from '@/types/Data'
import type { Cart } from '@/types/Cart'
import { db, actors } from '@/shared/db/db'
import { makeOrder } from '@/features/orders/makeOrder'
import { saveOrder } from '@/features/orders/saveOrder'
import { snapshotLine } from '@/entities/orders/snapshotLine'
import { paymentTerm } from '@/entities/orders/paymentTerm'
import { requestClientOrderInbox } from './requestClientOrderInbox'
import { acknowledgeClientOrder } from './acknowledgeClientOrder'
import { notify } from '@/shared/lib/notify'

const failedRequests = new Map<string, string>()

export async function importClientOrderRequests(data: Pick<Data, 'clients' | 'products' | 'settings'>) {
  const inbox = await requestClientOrderInbox()
  if (inbox.discussions)
    await db.transaction('rw', db.discussions, async () => {
      await db.discussions.clear()
      await db.discussions.bulkPut(inbox.discussions ?? [])
    })
  const deleted = new Set(inbox.deletedIds)
  for (const id of deleted) {
    await db.transaction('rw', db.orders, db.invoices, async (tx) => {
      actors.set(tx, 'Клиент')
      const order = await db.orders.get(id)
      if (
        order?.status === 'Черновик' &&
        order.comment === 'Заявка отправлена клиентом через личный кабинет'
      ) {
        await db.orders.delete(id)
        await db.invoices
          .where('kind')
          .equals('order')
          .and((invoice) => invoice.orderIds.includes(id))
          .delete()
      }
    })
    await acknowledgeClientOrder(id)
  }
  let failed = false
  const requests = inbox.requests
  for (const request of requests) {
    if (deleted.has(request.id)) continue
    try {
      const previous = await db.orders.get(request.id)
      if (previous && previous.status !== 'Черновик') {
        await acknowledgeClientOrder(request.id, request)
        failedRequests.delete(request.id)
        continue
      }
      if (previous) {
        const same =
          previous.note === request.note &&
          previous.date === request.deliveryDate &&
          (!request.deliveryAddress || previous.buyer.address === request.deliveryAddress) &&
          previous.lines.length === request.items.length &&
          request.items.every((item) =>
            previous.lines.some((line) => line.productId === item.productId && line.qty === item.qty),
          )
        if (same) {
          await acknowledgeClientOrder(request.id, request)
          failedRequests.delete(request.id)
          continue
        }
      }
      const client = data.clients.find((item) => item.id === request.clientId)
      if (!client) throw Error('Карточка клиента не найдена')
      const lines = request.items.map((item) => {
        const product = data.products.find((candidate) => candidate.id === item.productId)
        if (!product?.active) throw Error('Товар больше недоступен в каталоге')
        if (item.qty % product.pack) throw Error('Проверьте кратность упаковки')
        return snapshotLine(
          { ...product, price: round((product.price * (100 - (client.personalDiscount ?? 0))) / 100) },
          item.qty,
        )
      })
      const cart: Cart = {
        clientId: client.id,
        date: request.deliveryDate,
        term: paymentTerm(client),
        days: client.days,
        discount: 0,
        comment: 'Заявка отправлена клиентом через личный кабинет',
        lines,
      }
      const order = makeOrder(cart, client, data.settings, previous?.status ?? 'Черновик', previous)
      order.note = request.note
      if (request.deliveryAddress) {
        order.buyer = { ...order.buyer, address: request.deliveryAddress }
      }
      if (request.seriesId && request.repeatStep && request.repeatUntil)
        order.repeat = {
          seriesId: request.seriesId,
          step: request.repeatStep,
          until: request.repeatUntil,
          weekdays: request.repeatWeekdays ?? false,
        }
      await saveOrder(
        {
          ...order,
          id: request.id,
          number: previous?.number ?? 'З-' + request.id.slice(0, 6).toUpperCase(),
          created: previous?.created ?? request.createdAt,
        },
        previous,
        'edit',
        undefined,
        false,
        true,
      )
      await acknowledgeClientOrder(request.id, request)
      notify(
        (previous ? 'Изменена заявка № ' : 'Новая заявка № ') +
          (previous?.number ?? 'З-' + request.id.slice(0, 6).toUpperCase()) +
          ' · ' +
          client.name,
      )
      failedRequests.delete(request.id)
    } catch (error) {
      failed = true
      const message = error instanceof Error ? error.message : 'Не удалось создать заявку'
      if (failedRequests.get(request.id) !== message) {
        notify('Заявка клиента не добавлена в список: ' + message, true)
        failedRequests.set(request.id, message)
      }
    }
  }
  return !failed
}

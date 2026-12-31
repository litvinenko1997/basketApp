import type { Data } from '@/types/Data'
import type { Cart } from '@/types/Cart'
import { db } from '@/shared/db/db'
import { makeOrder } from '@/features/orders/makeOrder'
import { saveOrder } from '@/features/orders/saveOrder'
import { snapshotLine } from '@/entities/orders/snapshotLine'
import { paymentTerm } from '@/entities/orders/paymentTerm'
import { requestClientOrderInbox } from './requestClientOrderInbox'
import { acknowledgeClientOrder } from './acknowledgeClientOrder'
import { notify } from '@/shared/lib/notify'
import { readGithubClientAccounts } from './readGithubClientAccounts'
import { writePublicFile } from './writePublicFile'

const failedRequests = new Map<string, string>()

export async function importClientOrderRequests(data: Pick<Data, 'clients' | 'products' | 'settings'>) {
  const inbox = await requestClientOrderInbox()
  for (const id of inbox.deletedIds) {
    await db.orders.delete(id)
    await acknowledgeClientOrder(id)
  }
  const requests = inbox.requests
  for (const request of requests) {
    try {
      const previous = await db.orders.get(request.id)
      if (previous && previous.status !== 'Черновик') {
        if (!import.meta.env.DEV) {
          // Удаляем обработанную заявку из публичной очереди
          const database = await readGithubClientAccounts()
          const token = database.publicToken
          if (token) {
            await writePublicFile(
              'client-order-requests.json',
              {
                requests: inbox.requests.filter((item) => item.id !== request.id),
                deletedIds: inbox.deletedIds,
              },
              token,
              'basket · подтверждение заявки',
            )
          }
        } else {
          await acknowledgeClientOrder(request.id)
        }
        failedRequests.delete(request.id)
        continue
      }
      if (previous) {
        const same =
          previous.date === request.deliveryDate &&
          previous.lines.length === request.items.length &&
          request.items.every((item) =>
            previous.lines.some(
              (line) => line.productId === item.productId && line.qty === item.qty,
            ),
          )
        if (same) {
          await acknowledgeClientOrder(request.id)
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
        return snapshotLine(product, item.qty)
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
      await saveOrder({
        ...order,
        id: request.id,
        number: previous?.number ?? 'З-' + request.id.slice(0, 6).toUpperCase(),
        created: previous?.created ?? request.createdAt,
      }, previous)
      await acknowledgeClientOrder(request.id)
      notify(previous ? 'Заявка клиента обновлена' : 'Новая заявка клиента добавлена в раздел «Заявки»')
      failedRequests.delete(request.id)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Не удалось создать заявку'
      if (failedRequests.get(request.id) !== message) {
        notify('Заявка клиента не добавлена в список: ' + message, true)
        failedRequests.set(request.id, message)
      }
    }
  }
}

import { getDevice } from '@/shared/db/getDevice'
import { db } from '@/shared/db/db'
import { profile } from '@/shared/db/profile'
import { day } from '@/shared/lib/day'
import { sum } from '@/shared/lib/sum'
import { toParty } from '@/shared/lib/toParty'
import { returnLine } from '@/entities/orders/returnLine'
import { saveReturn } from './saveReturn'
import { requestClientReturnInbox } from '@/features/clients/requestClientReturnInbox'
import type { ReturnRecord } from '@/types/ReturnRecord'

export async function approveLinkedClientReturns(orderId: string) {
  if (!import.meta.env.DEV && !(await getDevice()).portalKey) return
  const requests = await requestClientReturnInbox()
  const failures: string[] = []
  for (const request of requests) {
    if (request.status !== 'pending' || request.linkedOrderId !== orderId) continue
    try {
      if (request.resolution === 'Скидка') throw Error('Укажите сумму скидки в разделе «Возвраты»')
      const existing = await db.returns.get(request.id)
      if (existing) continue

      const [client, order, target, savedSettings, history] = await Promise.all([
        db.clients.get(request.clientId),
        db.orders.get(request.orderId),
        db.orders.get(orderId),
        db.settings.get('profile'),
        db.returns.where('clientId').equals(request.clientId).toArray(),
      ])
      const settings = savedSettings?.id === 'profile' ? savedSettings : profile
      if (!client || !order || !target || !settings)
        throw Error('Не удалось оформить возврат к заявке клиента: проверьте данные клиента и накладных')
      if (target.clientId !== request.clientId || target.status === 'Черновик')
        throw Error('Заявка для автоматического возврата ещё не подтверждена')
      const lines = request.items.map((item) => {
        const source = order.lines.find((line) => line.productId === item.productId)
        if (!source) throw Error(`Товар «${item.productId}» не найден в исходной накладной`)
        return returnLine(order.id, source, item.qty, history)
      })
      const record: ReturnRecord = {
        id: request.id,
        number: 'В-' + request.id.slice(0, 6).toUpperCase(),
        date: day(),
        clientId: client.id,
        buyer: toParty(client),
        seller: settings,
        orderId: order.id,
        settlementOrderId: target.id,
        deliveryMode: 'nextOrder',
        lines,
        total: sum(lines.map((line) => line.lineTotal)),
        resolution: request.resolution,
        credit: 0,
        reason: request.reason,
        comment: request.comment,
        photo: '',
        restock: true,
      }
      await saveReturn(record)
    } catch (error) {
      failures.push(error instanceof Error ? error.message : 'Ошибка оформления возврата')
    }
  }
  if (failures.length) throw Error([...new Set(failures)].join('. '))
}

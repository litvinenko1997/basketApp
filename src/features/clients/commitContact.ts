import { Client } from '@/types/Client'
import { db } from '@/shared/db/db'
import { snapshotLine } from '@/entities/orders/snapshotLine'
import { day } from '@/shared/lib/day'
import { findDuplicateClient } from '@/entities/clients/findDuplicateClient'
export async function commitContact(
  next: Client,
  data: FormData,
  options: { preventDuplicate?: boolean } = {},
) {
  const sample = String(data.get('sample') ?? ''),
    qty = Number(data.get('sampleQty')),
    result = String(data.get('result') ?? '').trim()
  if (next.nextDate && !next.nextAction) throw Error('Укажите, что сделать при следующем контакте')
  if (sample && !next.nextDate) throw Error('После выдачи образца укажите дату следующего контакта')
  await db.transaction('rw', [db.clients, db.products], async () => {
    const current = await db.clients.get(next.id)
    if (options.preventDuplicate && !current) {
      const duplicate = findDuplicateClient(next, await db.clients.toArray())
      if (duplicate) {
        const phones = [duplicate.phone, ...(duplicate.phones ?? []).map((phone) => phone.phone)]
          .filter(Boolean)
          .join(', ')
        throw Error(
          `Клиент «${duplicate.name}» уже есть: точка «${duplicate.outlet}», адрес ${duplicate.address}, телефон ${phones || 'не указан'}.`,
        )
      }
    }
    const product = sample ? await db.products.get(sample) : undefined
    if (
      sample &&
      (!product?.active ||
        !Number.isInteger(qty) ||
        qty < 1 ||
        (product.stockMode === 'tracked' && qty > product.stock) ||
        (product.produced && product.produced > day()) ||
        (product.expires && product.expires < day()))
    )
      throw Error('Проверьте количество, остаток и срок годности образца')
    if (product?.stockMode === 'tracked')
      await db.products.update(product.id, { stock: product.stock - qty })
    const entry = {
      at: new Date().toISOString(),
      stage: next.stage,
      result:
        result ||
        (product
          ? 'Передан образец'
          : next.nextDate
            ? 'Запланировано: ' + next.nextAction
            : 'Контакт сохранён'),
      visitDate: current && result ? day() : undefined,
      sample: product
        ? { ...snapshotLine(product, qty), tracked: product.stockMode === 'tracked' }
        : undefined,
    }
    const activities = [...(current?.activities ?? [])]
    if (
      result ||
      product ||
      !current ||
      current.stage !== next.stage ||
      current.nextDate !== next.nextDate ||
      current.nextAction !== next.nextAction ||
      current.nextTime !== next.nextTime
    )
      activities.unshift(entry)
    await db.clients.put(Client.parse({ ...next, activities }))
  })
}

import { db } from '@/shared/db/db'
import { createDocument } from '@/features/pdf/createDocument'
import { createSummary } from '@/features/pdf/createSummary'
import { profile } from '@/shared/db/profile'
import { saveStatement } from './saveStatement'
export async function getDocument(id: string, rebuild = false) {
  if((await db.orders.get(id))?.invoiceDeleted)throw Error('Накладная удалена')
  const doc = await db.invoices.get(id)
  if (doc?.pdf && !rebuild) return doc
  if (doc?.kind === 'statement' && doc.range) return saveStatement(doc.clientId, doc.range, doc)
  if (doc?.kind === 'summary') {
    const client = await db.clients.get(doc.clientId)
    const seller = await db.settings.get('profile')
    const orders = await db.orders.bulkGet(doc.orderIds)
    if (!client || orders.some((o) => !o)) throw Error('Документы не найдены')
    return createSummary(
      orders.filter((o) => o !== undefined),
      client,
      seller?.id === 'profile' ? seller : profile,
      doc.period ?? '',
      doc,
    )
  }
  const source = (await db.orders.get(id)) ?? (await db.returns.get(id))
  if (!source) throw Error('Документ не найден')
  const result = await createDocument(source)
  await db.invoices.put(result)
  return result
}

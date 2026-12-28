import { db } from '@/shared/db/db'
import { profile } from '@/shared/db/profile'
import { day } from '@/shared/lib/day'
import { shortDate } from '@/shared/lib/shortDate'
import type { StatementRange } from '@/types/StatementRange'
import { Invoice } from '@/types/Invoice'
import { toParty } from '@/shared/lib/toParty'
import { statement } from '@/entities/metrics/statement'
import { balanceLabel } from '@/entities/metrics/balanceLabel'
import { findPeriodDocument } from './findPeriodDocument'
export async function saveStatement(clientId: string, range: StatementRange, previous?: Invoice) {
  const { from, to } = range
  if (!from || !to || from > to) throw Error('Проверьте границы периода')
  const period = (from === '0001-01-01' ? 'С начала работы' : shortDate(from)) + ' — ' + shortDate(to)
  const [client, sales, acts, settings, old] = await db.transaction(
    'r',
    [db.clients, db.orders, db.returns, db.settings, db.invoices],
    () =>
      Promise.all([
        db.clients.get(clientId),
        db.orders.where('clientId').equals(clientId).toArray(),
        db.returns.where('clientId').equals(clientId).toArray(),
        db.settings.get('profile'),
        previous ? db.invoices.get(previous.id) : findPeriodDocument(clientId, 'statement', period),
      ]),
  )
  if (!client) throw Error('Клиент удалён')
  const seller = settings?.id === 'profile' ? settings : profile
  const result = statement(clientId, sales, acts, range)
  const invoice = Invoice.parse({
    id: old?.id ?? crypto.randomUUID(),
    number: old?.number ?? 'АС-' + crypto.randomUUID().slice(0, 6).toUpperCase(),
    date: day(),
    clientId,
    kind: 'statement',
    range: { from, to },
    period,
    customer: client.name,
    status: balanceLabel(result.closing),
    total: Math.abs(result.closing),
    orderIds: result.orderIds,
    buyer: toParty(client),
    seller,
  })
  const { buildStatementPdf } = await import('./buildStatementPdf')
  invoice.pdf = await buildStatementPdf(invoice, result)
  await db.transaction('rw', [db.invoices, db.clients, db.orders, db.returns], async () => {
    const orders = await db.orders.where('clientId').equals(clientId).toArray(),
      records = await db.returns.where('clientId').equals(clientId).toArray()
    if (
      JSON.stringify([client, sales, acts]) !==
      JSON.stringify([await db.clients.get(clientId), orders, records])
    )
      throw Error('Расчёты изменились. Сформируйте акт ещё раз.')
    if ((await findPeriodDocument(clientId, 'statement', period))?.id !== old?.id || (previous && !old))
      throw Error('Документ изменился. Проверьте историю.')
    await db.invoices.put(invoice)
  })
  return invoice
}

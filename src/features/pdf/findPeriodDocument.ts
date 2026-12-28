import { db } from '@/shared/db/db'
export async function findPeriodDocument(
  clientId: string,
  kind: 'statement' | 'summary',
  period: string,
) {
  return db.invoices
    .where('clientId')
    .equals(clientId)
    .and((d) => d.kind === kind && d.period === period)
    .first()
}

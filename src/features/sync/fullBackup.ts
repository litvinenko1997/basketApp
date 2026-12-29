import { exportBackupJson } from '@/features/sync/exportBackupJson'
import { getDocument } from '@/features/pdf/getDocument'
import { validateBackup } from '@/features/sync/validateBackup'
export async function fullBackup(includeClientCredentials = false) {
  const data = await exportBackupJson(includeClientCredentials)
  const missing = data.invoices.filter((i) => !i.pdf)
  if (!missing.length) return validateBackup(data)
  for (const invoice of missing) await getDocument(invoice.id)
  const snapshot = validateBackup(await exportBackupJson(includeClientCredentials))
  if (snapshot.invoices.some((i) => !i.pdf))
    throw Error('Не удалось собрать все PDF. Повторите выгрузку.')
  return snapshot
}

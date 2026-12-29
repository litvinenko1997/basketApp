import type { ReturnRecord } from '@/types/ReturnRecord'
import type { Order } from '@/types/Order'
import { allocateCredits } from '@/entities/orders/allocateCredits'
import { createDocument } from '@/features/pdf/createDocument'
import { attachPendingReturns } from '@/features/returns/attachPendingReturns'
import { reconcileReturnCredits } from '@/entities/returns/reconcileReturnCredits'

export async function prepareDocuments(before: Order[], updated: Order[], records?: ReturnRecord[]) {
  const originals = new Map(before.map((o) => [o.id, o]))
  const next = new Map(originals)
  for (const o of updated) next.set(o.id, o)
  const attached = attachPendingReturns([...next.values()], records ?? [])
  const reconciled = reconcileReturnCredits(attached.orders, attached.records)
  const changes = []
  for (const after of allocateCredits(reconciled)) {
    const old = originals.get(after.id)
    if (!old || JSON.stringify(old) !== JSON.stringify(after))
      changes.push({
        before: old,
        after,
        invoice: await createDocument(after, attached.records),
      })
  }
  return { changes, returns: attached.records }
}

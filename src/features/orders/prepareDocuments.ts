import type { Order } from '@/types/Order'
import { allocateCredits } from '@/entities/orders/allocateCredits'
import { createDocument } from '@/features/pdf/createDocument'
export async function prepareDocuments(before: Order[], updated: Order[]) {
  const originals = new Map(before.map((o) => [o.id, o]))
  const next = new Map(originals)
  for (const o of updated) next.set(o.id, o)
  const changes = []
  for (const after of allocateCredits([...next.values()])) {
    const old = originals.get(after.id)
    if (!old || JSON.stringify(old) !== JSON.stringify(after))
      changes.push({ before: old, after, invoice: await createDocument(after) })
  }
  return changes
}

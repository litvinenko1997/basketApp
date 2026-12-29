import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { attachPendingReturns } from '@/features/returns/attachPendingReturns'
import { reconcileReturnCredits } from '@/entities/returns/reconcileReturnCredits'
import { allocateCredits } from '@/entities/orders/allocateCredits'
import type { Transaction } from 'dexie'

export async function upgradeReturnSettlements(transaction: Transaction) {
  const orderTable = transaction.table('orders')
  const returnTable = transaction.table('returns')
  const invoiceTable = transaction.table('invoices')
  const orders = (await orderTable.toArray()) as Order[]
  const records = (await returnTable.toArray()) as ReturnRecord[]
  const originalRecords = records.map((record) => ({ ...record }))
  for (const record of records) {
    if (
      record.deliveryMode === 'delivered' &&
      record.deliveryDate &&
      !record.settlementOrderId
    ) {
      record.deliveryMode = 'standalone'
      record.deliveredOn ??= record.deliveryDate
    }
  }
  const attached = attachPendingReturns(orders, records)
  const updated = allocateCredits(reconcileReturnCredits(attached.orders, attached.records))
  const changed = new Set<string>()
  for (const order of updated) {
    const old = orders.find((item) => item.id === order.id)
    if (JSON.stringify(old) !== JSON.stringify(order)) changed.add(order.id)
  }
  if (changed.size) {
    await orderTable.bulkPut(updated)
    for (const invoice of (await invoiceTable.toArray()) as Array<{
      id: string
      orderIds: string[]
      pdf?: string
    }>) {
      if (changed.has(invoice.id) || invoice.orderIds.some((id) => changed.has(id)))
        await invoiceTable.update(invoice.id, { pdf: undefined })
    }
  }
  if (JSON.stringify(originalRecords) !== JSON.stringify(attached.records))
    await returnTable.bulkPut(attached.records)
}

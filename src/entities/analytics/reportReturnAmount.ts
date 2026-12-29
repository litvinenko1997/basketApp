import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'

export function reportReturnAmount(scope: AnalyticsScope, record: ReturnRecord) {
  const target = record.settlementOrderId
    ? scope.orderById.get(record.settlementOrderId)
    : undefined
  return target ? returnSettlementAmount(record, target) : record.credit ?? record.total
}

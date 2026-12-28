import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { Line } from '@/types/Line'
export function productGroupId(l: Line, s: AnalyticsScope, category: boolean) {
  return category
    ? l.category || s.productById.get(l.productId)?.category || 'Без категории'
    : JSON.stringify([l.productId, l.unit])
}

import type { ReturnRecord } from '@/types/ReturnRecord'
export function linkedReturn(returns: ReturnRecord[], orderId: string, productId: string) {
  return returns.find((r) => r.lines.some((l) => l.sourceId === orderId && l.productId === productId))
}

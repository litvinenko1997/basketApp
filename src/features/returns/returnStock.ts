import type { ReturnRecord } from '@/types/ReturnRecord'
export function returnStock(record: ReturnRecord | undefined, productId: string) {
  if (!record) return 0
  const received =
    record.restock === false
      ? 0
      : record.lines.reduce(
          (n, l) => n + (l.productId === productId && l.tracked !== false ? l.qty : 0),
          0,
        )
  const issued = (record.replacements ?? []).reduce(
    (n, l) => n + (l.productId === productId && l.tracked !== false ? l.qty : 0),
    0,
  )
  return received - issued
}

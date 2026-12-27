import type { Line } from '@/types/Line'
import type { Product } from '@/types/Product'
import { shiftDate } from '@/shared/lib/shiftDate'
export function fulfilment(line: Line, product: Product | undefined, date: string): Line {
  if (!product) return line
  const produced = product.stockMode === 'daily' ? date : product.produced
  const expires =
    product.expires || (produced && product.shelfDays ? shiftDate(produced, product.shelfDays) : '')
  return {
    ...line,
    daily: product.stockMode === 'daily',
    produced,
    expires,
    shelfDays: product.shelfDays,
    tracked: product.stockMode === 'tracked',
  }
}

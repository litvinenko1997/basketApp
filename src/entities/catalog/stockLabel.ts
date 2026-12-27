import type { Product } from '@/types/Product'
export function stockLabel(p: Product) {
  return p.stockMode === 'daily'
    ? 'Под заказ'
    : p.stockMode === 'free'
      ? 'Без учёта остатка'
      : 'Остаток ' + p.stock + ' ' + p.unit
}

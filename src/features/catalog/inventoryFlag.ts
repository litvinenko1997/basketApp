import type { Product } from '@/types/Product'
import { shiftDate } from '@/shared/lib/shiftDate'
export function inventoryFlag(p: Product, today: string) {
  return !p.active
    ? 'Архив'
    : p.expires && p.expires < today
      ? 'Просрочено'
      : p.expires && p.expires <= shiftDate(today, 7)
        ? 'Срок до 7 дней'
        : p.stockMode === 'tracked' && (p.stock < p.pack || p.stock <= p.minimum)
          ? 'Мало товара'
          : ''
}

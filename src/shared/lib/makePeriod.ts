import type { Period } from '@/types/Period'
import { shiftDate } from '@/shared/lib/shiftDate'
export function makePeriod(mode: string, today: string): Period {
  return {
    mode,
    from:
      mode === 'Всё время'
        ? '0001-01-01'
        : mode === 'Месяц'
          ? today.slice(0, 8) + '01'
          : shiftDate(today, mode === 'Сегодня' ? 0 : mode === '7 дней' ? -6 : -29),
    to: mode === 'Всё время' ? '9999-12-31' : today,
  }
}

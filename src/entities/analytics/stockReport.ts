import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { docLink } from '@/entities/analytics/docLink'
import { groupRows } from '@/entities/analytics/groupRows'
import { calendarDays } from '@/entities/analytics/calendarDays'
import { inventoryFlag } from '@/features/catalog/inventoryFlag'
import { posted } from '@/entities/orders/posted'
import { isOpen } from '@/entities/orders/isOpen'
import { shiftDate } from '@/shared/lib/shiftDate'
export function stockReport(s: AnalyticsScope, mode: string): Report {
  const list = s.products.filter((p) => (mode === 'Под заказ' ? p.stockMode === 'daily' : true))
  const sales = groupRows(
    s.sales.flatMap((o) => o.lines.map((l) => ({ o, l }))),
    (x) => JSON.stringify([x.l.productId, x.l.unit]),
  )
  const pending = groupRows(
    s.orders
      .filter((o) => posted(o) && isOpen(o) && o.date >= s.today && o.date <= shiftDate(s.today, 7))
      .flatMap((o) => o.lines.map((l) => ({ o, l }))),
    (x) => JSON.stringify([x.l.productId, x.l.unit]),
  )
  const days = calendarDays(s.period.from, s.period.to) + 1
  const rows: ReportRow[] = list
    .map((p) => {
      const id = JSON.stringify([p.id, p.unit]),
        records = sales.get(id) ?? [],
        booked = pending.get(id) ?? []
      const qty = sum(records.map((v) => v.l.qty)),
        need = sum(booked.map((v) => v.l.qty)),
        tracked = p.stockMode === 'tracked'
      const group =
        inventoryFlag(p, s.today) ||
        (p.stockMode === 'daily'
          ? 'Под заказ'
          : !tracked
            ? 'Без учёта'
            : !qty
              ? 'Без продаж'
              : 'В норме')
      return {
        id,
        title: p.name,
        note: p.sku + ' · ' + p.unit + ' · ' + p.category,
        href: '#/catalog/' + p.id,
        group,
        values: [
          group,
          tracked ? p.stock : '—',
          need,
          qty,
          tracked && qty ? Math.floor((p.stock * days) / qty) : '—',
          p.expires,
          tracked ? sum([p.stock * p.price]) : 0,
          p.shelfDays || '—',
        ],
        links: [
          ...booked.map((x) => docLink(x.o, x.l.qty + ' ' + p.unit, 'План')),
          ...records.map((x) => docLink(x.o, x.l.qty + ' ' + p.unit)),
        ],
      }
    })
    .sort((a, b) => Number(b.values[2]) - Number(a.values[2]))
  return {
    title: mode,
    first: 'Товар',
    rows,
    columns: [
      ['Состояние', 'text'],
      ['Свободно'],
      ['План, 7 дн.'],
      ['Отгружено'],
      ['Хватит, дн.'],
      ['Годен до', 'date'],
      ['Стоимость', 'rub'],
      ['Срок, дн.'],
    ],
    sumColumns: [6],
    explanation:
      'Весь склад на сегодня. Свободный остаток уже учитывает резерв. План включает сегодня и 7 дней вперёд. Запас в днях основан на темпе отгрузок выбранного периода. Стоимость рассчитана по текущим ценам продажи.',
    stats: [
      {
        label: 'Стоимость остатков',
        value: money(sum(rows.map((r) => Number(r.values[6])))),
        hint: 'По розничной цене',
      },
      {
        label: 'Мало товара',
        value: String(
          list.filter(
            (p) => p.active && p.stockMode === 'tracked' && (p.stock <= p.minimum || p.stock < p.pack),
          ).length,
        ),
        hint: 'С учётом кратности',
      },
      {
        label: 'Истекает / истёк',
        value:
          rows.filter((r) => r.group === 'Срок до 7 дней').length +
          ' / ' +
          rows.filter((r) => r.group === 'Просрочено').length,
        hint: 'В ближайшие 7 дней',
      },
      {
        label: 'Без отгрузок',
        value: String(rows.filter((r) => !r.values[3] && r.group !== 'Архив').length),
        hint: 'Активных за период',
      },
    ],
  }
}

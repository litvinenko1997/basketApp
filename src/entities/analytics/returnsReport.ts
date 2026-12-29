import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { docLink } from '@/entities/analytics/docLink'
import { groupRows } from '@/entities/analytics/groupRows'
import { reportReturnAmount } from '@/entities/analytics/reportReturnAmount'
export function returnsReport(s: AnalyticsScope, mode: string): Report {
  const list = s.refunds,
    items = mode === 'По товарам',
    byAct = mode === 'По актам'
  const groups = groupRows(
    list.flatMap((r) => r.lines.map((l) => ({ r, l }))),
    ({ r, l }) => (items ? JSON.stringify([l.productId, l.unit]) : byAct ? r.id : r.reason),
  )
  const rows: ReportRow[] = Array.from(groups, ([id, group]) => {
    const { r, l } = group[0],
      acts = [...new Set(group.map((x) => x.r))]
    const kind = r.resolution ?? 'Возврат денег'
    const value = sum(group.map((x) => x.l.lineTotal)),
      cash = sum(
        group
          .filter((x) => (x.r.resolution ?? 'Возврат денег') === 'Возврат денег')
          .map((x) => x.l.lineTotal),
      )
    const links = [
      ...acts.map((a) =>
        docLink(
          a,
          money(reportReturnAmount(s, a)),
          a.resolution ?? 'Возврат денег',
        ),
      ),
      ...[...new Set(group.map((x) => x.l.sourceId!))].flatMap((k) => {
        const o = s.orderById.get(k)
        return o ? [docLink(o)] : []
      }),
    ]
    return {
      id,
      title: items ? l.name : byAct ? r.buyer.name : id,
      note: items
        ? l.sku + ' · ' + l.unit
        : byAct
          ? '№ ' + r.number + ' · ' + r.reason + ' · ' + kind + (r.photo ? ' · Фото' : '')
          : 'Клиентов · ' + new Set(acts.map((a) => a.clientId)).size,
      href: byAct ? '#/returns/' + id : undefined,
      group: byAct ? kind : undefined,
      values: [
        value,
        cash,
        items
          ? '—'
          : sum(
              acts
                .filter((a) => a.resolution === 'Скидка')
                .map((act) => reportReturnAmount(s, act)),
            ),
        acts.filter((a) => a.resolution === 'Обмен').length,
        acts.length,
        items ? sum(group.map((x) => x.l.qty)) : '—',
        byAct ? r.date : '',
      ],
      links,
    }
  })
  return {
    title: mode,
    first: items ? 'Товар' : byAct ? 'Акт' : 'Причина',
    rows,
    columns: [
      ['По актам', 'rub'],
      ['Деньгами', 'rub'],
      ['Скидки', 'rub'],
      ['Обменов'],
      ['Актов'],
      ['Единиц'],
      ['Дата', 'date'],
    ],
    sumColumns: items ? [0, 1] : [0, 1, 2, 3, 4],
    explanation:
      'По актам показана стоимость товара. Сумма возврата или скидки уменьшает связанную следующую накладную один раз; обмен также вычитается, а товар взамен указывается отдельно. Нажмите на строку для перехода к актам и отгрузкам.',
    stats: [
      {
        label: 'Возвраты · ' + list.length,
        value: money(s.current.returned),
        hint: 'Стоимость по актам',
      },
      { label: 'Возврат денег', value: money(s.current.cash), hint: 'В счёт расчётов' },
      {
        label: 'Скидки',
        value: money(
          sum(
            list
              .filter((a) => a.resolution === 'Скидка')
              .map((act) => reportReturnAmount(s, act)),
          ),
        ),
        hint: 'На накладные поставки',
      },
      {
        label: 'Обмены',
        value: String(list.filter((a) => a.resolution === 'Обмен').length),
        hint: 'Стоимость вычтена из поставки',
      },
    ],
  }
}

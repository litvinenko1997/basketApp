import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { docLink } from '@/entities/analytics/docLink'
import { abcClass } from '@/entities/analytics/abcClass'
import { productShares } from '@/entities/analytics/productShares'
import { groupRows } from '@/entities/analytics/groupRows'
import { round } from '@/shared/lib/round'
import { productGroupId } from './productGroupId'
export function productReport(s: AnalyticsScope, mode: string): Report {
  const category = mode === 'По категориям'
  const items = s.sales.flatMap(productShares)
  const collected = groupRows(
    s.current.entries.flatMap((e) => productShares({ ...e.order, total: e.amount })),
    (x) => productGroupId(x.line, s, category),
  )
  const acts = s.refunds.flatMap((record) => record.lines.map((line) => ({ record, line })))
  const sales = groupRows(items, (x) => productGroupId(x.line, s, category)),
    returns = groupRows(acts, (x) => productGroupId(x.line, s, category))
  const groups = [...new Set([...sales.keys(), ...returns.keys(), ...collected.keys()])]
    .map((id) => {
      const income = sales.get(id) ?? [],
        out = returns.get(id) ?? []
      return { id, income, out, gross: sum(income.map((v) => v.amount)) }
    })
    .sort((a, b) => b.gross - a.gross)
  let before = 0
  const rows: ReportRow[] = groups.map(({ id, income, out, gross }) => {
    const l = income[0]?.line ?? out[0]?.line ?? collected.get(id)![0].line
    const group = abcClass(before, gross, s.current.gross),
      share = s.current.gross ? gross / s.current.gross : 0
    before = sum([before, gross])
    const qty = sum(income.map((x) => x.line.qty)),
      back = sum(out.map((x) => x.line.qty))
    const cash = sum(
      out.map((x) =>
        (x.record.resolution ?? 'Возврат денег') === 'Возврат денег' ? x.line.lineTotal : 0,
      ),
    )
    const links = [
      ...(collected.get(id) ?? [])
        .filter((x) => !income.some((i) => i.order.id === x.order.id))
        .map((x) => docLink(x.order, money(x.amount), 'Оплата · ' + x.line.name)),
      ...income.map((x) => docLink(x.order, money(x.amount), x.line.name + ' × ' + x.line.qty)),
      ...out.map((x) =>
        docLink(
          x.record,
          money(x.line.lineTotal),
          x.line.name + ' · ' + (x.record.resolution ?? 'Возврат денег'),
        ),
      ),
    ]
    return {
      id,
      title: category ? id : l.name,
      note: (category ? '' : l.sku + ' · ' + l.unit + ' · ') + group,
      href: !category && s.productById.has(l.productId) ? '#/catalog/' + l.productId : undefined,
      links,
      group,
      bar: share,
      values: [
        sum((collected.get(id) ?? []).map((e) => e.amount)),
        gross,
        round(share * 100),
        group,
        new Set(income.map((x) => x.order.clientId)).size,
        category ? '—' : qty,
        category ? '—' : back,
        cash,
      ],
    }
  })
  return {
    title: mode + ' · ABC',
    first: category ? 'Категория' : 'Товар',
    rows,
    columns: [
      ['Выручка', 'rub'],
      ['Отгружено', 'rub'],
      ['Доля', 'percent'],
      ['Класс', 'text'],
      ['Клиентов'],
      ['Продано'],
      ['Возврат, ед.'],
      ['Деньгами', 'rub'],
    ],
    sumColumns: [0, 1, 7],
    explanation:
      'ABC по сумме отгрузок после скидок. Группа A набирает первые 80%, B — до 95%, C — остаток. Выручка распределена по позициям пропорционально их стоимости с точностью до копейки. Количество указано в единицах товара.',
    stats: [
      {
        label: 'Продано товаров',
        value: String(new Set(items.map((x) => x.line.productId)).size),
        hint: 'Разных позиций',
      },
      ...['A', 'B', 'C'].map((g) => {
        const list = rows.filter((v) => v.group === g)
        return {
          label: 'Класс ' + g + ' · ' + list.length,
          value: money(sum(list.map((v) => Number(v.values[1])))),
          hint: 'По отгрузкам',
        }
      }),
    ],
  }
}

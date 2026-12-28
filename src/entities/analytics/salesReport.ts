import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { productShares } from './productShares'
import { groupRows } from './groupRows'
import { within } from '@/shared/lib/within'
import { docLink } from './docLink'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { shortDate } from '@/shared/lib/shortDate'
export function salesReport(s: AnalyticsScope, mode: string): Report {
  const overall = mode === 'Сводка по товарам',
    opportunity = mode === 'Что предложить'
  const end = s.period.to < s.today ? s.period.to : s.today
  const rank = new Map<string, number>()
  for (const o of s.sales)
    for (const l of o.lines) rank.set(l.productId, (rank.get(l.productId) ?? 0) + 1)
  const pastProducts = new Map<string, Set<string>>()
  for (const order of s.orders) {
    const date = shipmentDay(order)
    if (!date || date > end) continue
    const list = pastProducts.get(order.clientId) ?? new Set<string>()
    for (const l of order.lines) list.add(l.productId)
    pastProducts.set(order.clientId, list)
  }
  const candidates = groupRows(
    s.products
      .filter(
        (p) =>
          p.active &&
          (p.stockMode !== 'tracked' || p.stock >= p.pack) &&
          (!p.expires || p.expires >= s.today) &&
          (!p.produced || p.produced <= s.today),
      )
      .sort((a, b) => (rank.get(b.id) ?? 0) - (rank.get(a.id) ?? 0)),
    (p) => p.category,
  )
  const items = s.orders.filter((o) => shipmentDay(o) && shipmentDay(o)! <= end).flatMap(productShares)
  const groups = groupRows(items, (x) =>
    JSON.stringify([overall ? '' : x.order.clientId, x.line.productId, x.line.unit]),
  )
  const rows: ReportRow[] = []
  for (const [id, history] of groups) {
    const current = history.filter((x) => within(shipmentDay(x.order)!, s.period)),
      prior = s.previous ? history.filter((x) => within(shipmentDay(x.order)!, s.previous!)) : []
    const recent = [...history].sort((a, b) =>
      shipmentDay(b.order)!.localeCompare(shipmentDay(a.order)!),
    )[0]
    const { line, order } = recent,
      client = s.buyers.get(order.clientId)
    const date = shipmentDay(order)!,
      days = Math.round((Date.parse(end) - Date.parse(date)) / 86400000)
    const qty = sum(current.map((x) => x.line.qty)),
      was = sum(prior.map((x) => x.line.qty)),
      amount = sum(current.map((x) => x.amount))
    const idle = days >= (s.settings.inactivityDays ?? 30)
    if (!qty && (overall || (!idle && !was))) continue
    const product = s.productById.get(line.productId)
    const available =
      !!product?.active &&
      (!product.expires || product.expires >= s.today) &&
      (!product.produced || product.produced <= s.today) &&
      (product.stockMode !== 'tracked' || product.stock >= product.pack)
    const trend = idle
      ? 'Давно не брали'
      : was > qty
        ? 'Снижение'
        : qty > was && was
          ? 'Рост'
          : !was && qty
            ? s.previous
              ? 'Без прошлых продаж'
              : 'Покупали'
            : 'Стабильно'

    const links = (current.length ? current : history.slice(0, 5)).map((x) =>
      docLink(
        x.order,
        money(x.amount),
        x.order.buyer.name +
          ' · ' +
          shortDate(shipmentDay(x.order)!) +
          ' · ' +
          x.line.qty +
          ' ' +
          x.line.unit,
      ),
    )
    const tip = overall
      ? undefined
      : candidates
          .get(product?.category ?? line.category ?? '')
          ?.find((p) => !pastProducts.get(order.clientId)?.has(p.id))
    if (opportunity && !tip && (!available || (!idle && was <= qty))) continue
    if (!overall) {
      links.unshift({
        label: 'Новый заказ · ' + (client?.name ?? order.buyer.name),
        href: '#/orders/new/' + order.clientId,
        value: 'Создать',
      })
      if (tip)
        links.push({
          label: 'Ещё не покупали · ' + tip.name,
          href: '#/catalog/' + tip.id,
          value: money(tip.price),
        })
    }
    rows.push({
      id,
      title: line.name,
      note: [overall ? line.sku : (client?.name ?? order.buyer.name), line.unit, trend].join(' · '),
      href: overall ? (product ? '#/catalog/' + product.id : undefined) : '#/clients/' + order.clientId,
      links,
      group: trend,
      values: [
        amount,
        qty,
        line.unit,
        was,
        qty - was,
        date,
        days,
        new Set(current.map((x) => x.order.clientId)).size,
        overall
          ? line.sku
          : !available
            ? (tip?.name ?? 'Недоступно')
            : idle || qty < was
              ? 'Повторить ' + recent.line.qty + ' ' + line.unit
              : (tip?.name ?? '—'),
      ],
    })
  }
  rows.sort((a, b) =>
    opportunity ? Number(b.values[6]) - Number(a.values[6]) : Number(b.values[0]) - Number(a.values[0]),
  )
  return {
    title: mode,
    first: 'Товар',
    rows,
    columns: [
      ['Отгружено', 'rub'],
      ['Количество'],
      ['Ед.', 'text'],
      ['Было'],
      ['Изменение'],
      ['Последняя', 'date'],
      ['Дней назад'],
      ['Клиентов'],
      [overall ? 'Артикул' : 'Предложение', 'text'],
    ],
    sumColumns: [0],
    explanation:
      'Фактические отгрузки после скидок. Выручка по оплатам указана в обзоре. ' +
      (s.previous
        ? 'Количество сравнивается с предыдущим равным периодом. '
        : 'За всё время сравнение недоступно. ') +
      'Давность на конец периода. Предложения учитывают доступность и прошлые покупки. Откройте строку для просмотра накладных.',
    stats: [
      {
        label: 'Отгрузки · ' + s.current.count,
        value: money(s.current.gross),
        hint: 'Все поставки за период',
      },
      { label: 'Выручка', value: money(s.current.revenue), hint: 'По оплатам' },
      {
        label: 'Снижение',
        value: String(rows.filter((x) => x.group === 'Снижение').length),
        hint: 'Позиций в таблице',
      },
      {
        label: 'Давно не брали',
        value: String(rows.filter((x) => x.group === 'Давно не брали').length),
        hint: 'От ' + (s.settings.inactivityDays ?? 30) + ' дней',
      },
    ],
  }
}

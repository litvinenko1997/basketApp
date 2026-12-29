import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { docLink } from './docLink'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'

export function suggestionReport(s: AnalyticsScope, hidden: boolean): Report {
  const end = s.period.to < s.today ? s.period.to : s.today
  const threshold = s.settings.productInactivityDays ?? 14
  const latest = new Map<
    string,
    { date: string; order: (typeof s.orders)[number]; line: (typeof s.orders)[number]['lines'][number] }
  >()
  for (const order of s.orders) {
    const date = shipmentDay(order)
    if (!date || date > end) continue
    for (const line of order.lines) {
      const key = JSON.stringify([order.clientId, line.productId])
      const current = latest.get(key)
      if (!current || date > current.date || (date === current.date && order.created > current.order.created))
        latest.set(key, { date, order, line })
    }
  }
  const rows: ReportRow[] = []
  for (const client of s.clients) {
    const excluded = new Set(client.excludedSuggestionProductIds ?? [])
    for (const product of s.products) {
      if (!product.active || (hidden ? !excluded.has(product.id) : excluded.has(product.id))) continue
      const available =
        (!product.expires || product.expires >= s.today) &&
        (!product.produced || product.produced <= s.today) &&
        (product.stockMode !== 'tracked' || product.stock >= product.pack)
      if (!hidden && !available) continue
      const purchase = latest.get(JSON.stringify([client.id, product.id]))
      const days = purchase
        ? Math.max(0, Math.round((Date.parse(end) - Date.parse(purchase.date)) / 86400000))
        : undefined
      if (!hidden && purchase && days! < threshold) continue
      const group = purchase ? 'Давно не брали' : 'Не заказывали'
      const links = [
        {
          label: 'Новый заказ · ' + client.name,
          href: '#/orders/new/' + client.id,
          value: 'Создать',
        },
      ]
      if (purchase)
        links.push(
          docLink(
            purchase.order,
            money(purchase.line.lineTotal),
            shortDate(purchase.date) + ' · ' + purchase.line.qty + ' ' + purchase.line.unit,
          ),
        )
      rows.push({
        id: product.id,
        title: product.name,
        note: [client.name, product.category, group].join(' · '),
        href: '#/catalog/' + product.id,
        links,
        group,
        values: [
          purchase?.date ?? '',
          days ?? '',
          purchase?.line.qty ?? '',
          product.price,
          product.sku,
        ],
      })
    }
  }
  rows.sort((a, b) => {
    if (a.group !== b.group) return a.group === 'Давно не брали' ? -1 : 1
    return Number(b.values[1]) - Number(a.values[1])
  })
  const neverOrdered = rows.filter((row) => row.group === 'Не заказывали').length
  const longUnordered = rows.length - neverOrdered
  return {
    title: hidden ? 'Скрытые товары' : 'Что предложить',
    first: 'Товар',
    rows,
    columns: [
      ['Последний заказ', 'date'],
      ['Дней назад', 'number'],
      ['Количество', 'number'],
      ['Цена', 'rub'],
      ['Артикул', 'text'],
    ],
    explanation: hidden
      ? 'Скрытые товары не показываются в рекомендациях. Нажмите иконку рядом с товаром, чтобы вернуть его.'
      : `Показаны товары каталога, которые клиент не заказывал или не заказывал ${threshold} дней. Учитываются активность товара, остаток и срок годности. Порог настраивается в профиле.`,
    stats: hidden
      ? [
          { label: 'Скрыто', value: String(rows.length), hint: 'Можно вернуть в предложения' },
          { label: 'Порог повтора', value: threshold + ' дн.', hint: 'Настройка профиля' },
        ]
      : [
          { label: 'К предложению', value: String(rows.length), hint: 'Доступные товары каталога' },
          { label: 'Не заказывали', value: String(neverOrdered), hint: 'Ранее не покупались' },
          { label: 'Давно не брали', value: String(longUnordered), hint: 'От ' + threshold + ' дней' },
          { label: 'Порог повтора', value: threshold + ' дн.', hint: 'Настройка профиля' },
        ],
  }
}

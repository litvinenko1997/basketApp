import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { docLink } from '@/entities/analytics/docLink'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { dueDate } from '@/entities/orders/dueDate'
import { balance } from '@/entities/orders/balance'
import { transferred } from '@/entities/orders/transferred'
import { calendarDays } from '@/entities/analytics/calendarDays'
import { shortDate } from '@/shared/lib/shortDate'
export function paymentReport(s: AnalyticsScope, mode: string): Report {
  const flows = mode === 'Поступления за период'
  const list = mode === 'Отгрузки за период' ? s.sales : s.orders.filter(shipmentDay)
  const changes = [...s.payments].sort((a, b) => b.at.localeCompare(a.at))
  const rows: ReportRow[] = flows
    ? changes.map((e, i) => ({
        id: e.order.id + i,
        title: e.order.buyer.name,
        note:
          '№ ' +
          e.order.number +
          ' · ' +
          (e.undated ? 'по дате отгрузки' : new Date(e.at).toLocaleTimeString('ru-RU')),
        group: e.amount > 0 ? 'Поступление' : 'Уменьшение',
        href: '#/orders/' + e.order.id,
        values: [e.amount, e.date, e.before, e.after],
        links: [docLink(e.order)],
      }))
    : list
        .map((o) => {
          const amount = balance(o),
            due = dueDate(o),
            days = amount > 0 ? Math.max(0, calendarDays(due, s.today)) : 0
          const group =
            amount < 0
              ? 'К зачёту'
              : !amount
                ? 'Закрыто'
                : !days
                  ? 'В срок'
                  : days <= 7
                    ? '1–7 дней'
                    : days <= 30
                      ? '8–30 дней'
                      : days <= 60
                        ? '31–60 дней'
                        : 'Свыше 60 дней'
          return {
            id: o.id,
            title: o.buyer.name,
            note: '№ ' + o.number + ' · ' + group,
            group,
            href: '#/orders/' + o.id,
            values: [
              Math.max(0, amount),
              days,
              due,
              o.paid,
              transferred(o),
              Math.max(0, -amount),
              o.total,
              shipmentDay(o)!,
            ],
            links: [
              docLink(o),
              ...(o.transfers ?? []).map((t) => ({
                label: 'Зачёт · № ' + t.number,
                href: '#/orders/' + t.id,
                value: money(t.amount),
              })),
              { label: 'Карточка клиента', value: o.buyer.name, href: '#/clients/' + o.clientId },
            ],
          }
        })
        .sort(
          (a, b) =>
            Number(b.values[1]) - Number(a.values[1]) || Number(b.values[0]) - Number(a.values[0]),
        )
  const late = rows.filter((r) => Number(r.values[1]) > 0),
    incoming = sum(changes.map((e) => Math.max(0, e.amount))),
    refund = sum(changes.map((e) => Math.max(0, -e.amount)))
  return {
    title: mode,
    first: flows ? 'Платёж' : 'Накладная',
    rows,
    columns: flows
      ? [
          ['Изменение', 'rub'],
          ['Когда', 'date'],
          ['Было', 'rub'],
          ['Стало', 'rub'],
        ]
      : [
          ['Долг', 'rub'],
          ['Просрочка, дн.'],
          ['Срок', 'date'],
          ['Получено', 'rub'],
          ['Зачёт ±', 'rub'],
          ['К зачёту', 'rub'],
          ['Сумма', 'rub'],
          ['Отгрузка', 'date'],
        ],
    sumColumns: flows ? [0] : [0, 3, 4, 5, 6],
    explanation: flows
      ? 'Журнал новых платежей и исправлений по дате записи. Оплаты без даты показаны в день отгрузки. Зачёты по возвратам не считаются поступлением.'
      : 'Остатки на ' +
        shortDate(s.today) +
        ' по фактическим отгрузкам. Выберите группу, чтобы увидеть сумму долгов по сроку просрочки. Предоплата до отгрузки видна в журнале поступлений.',
    stats: flows
      ? [
          { label: 'Получено', value: money(incoming), hint: 'Положительные суммы' },
          { label: 'Корректировки', value: money(refund), hint: 'В сторону уменьшения' },
          { label: 'Итого поступило', value: money(sum([incoming, -refund])), hint: 'За период' },
          { label: 'Операции', value: String(changes.length), hint: 'Изменений оплаты' },
        ]
      : [
          {
            label: 'К получению',
            value: money(sum(rows.map((r) => Number(r.values[0])))),
            hint: 'Накладных с долгом · ' + rows.filter((r) => Number(r.values[0]) > 0).length,
          },
          {
            label: 'Просрочено',
            value: money(sum(late.map((r) => Number(r.values[0])))),
            hint: 'Накладных · ' + late.length,
          },
          {
            label: 'Свыше 30 дней',
            value: money(
              sum(late.filter((r) => Number(r.values[1]) > 30).map((r) => Number(r.values[0]))),
            ),
            hint: 'Требуют внимания',
          },
          {
            label: 'К зачёту',
            value: money(sum(rows.map((r) => Number(r.values[5])))),
            hint: 'Остаток клиентам',
          },
        ],
  }
}

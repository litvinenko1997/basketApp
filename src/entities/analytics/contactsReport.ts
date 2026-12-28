import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'

import { docLink } from '@/entities/analytics/docLink'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export function contactsReport(s: AnalyticsScope, mode: string): Report {
  const tasks = mode === 'Предстоящие задачи',
    sample = mode === 'Образцы за период'
  const list = [...s.activities]
    .filter((a) => !sample || a.sample)
    .sort((a, b) => b.at.localeCompare(a.at))
  const todo = s.clients
    .filter((c) => c.nextDate)
    .sort((a, b) => (a.nextDate + a.nextTime).localeCompare(b.nextDate + b.nextTime))
  const trial = s.activities.filter((a) => a.sample),
    buyers = new Set(trial.map((a) => a.client.id)),
    converted = new Set<string>()
  const entries = list.map((a) => {
    const order = a.sample
      ? (s.shippedByClient.get(a.client.id) ?? [])
          .filter(
            (o) => shipmentDay(o)! >= a.date && o.lines.some((l) => l.productId === a.sample!.productId),
          )
          .sort((x, y) => shipmentDay(x)!.localeCompare(shipmentDay(y)!))[0]
      : undefined
    if (order) converted.add(a.client.id)
    return { a, order }
  })
  const rows: ReportRow[] = tasks
    ? todo.map((c) => ({
        id: c.id,
        title: c.name,
        note: c.address,
        href: '#/clients/' + c.id,
        group: c.nextDate < s.today ? 'Просрочено' : c.nextDate === s.today ? 'Сегодня' : 'Позже',
        values: [c.nextDate, c.nextTime, c.nextAction, c.stage, c.contact, c.phone],
        links: [],
      }))
    : entries.map(({ a, order }, i) => ({
        id: a.at + i,
        title: a.client.name,
        note: a.client.locality + ' · ' + a.stage,
        group: sample ? (order ? 'Купили' : 'Нет покупки') : a.stage,
        href: '#/clients/' + a.client.id,
        values: [
          a.date,
          a.result,
          a.sample ? a.sample.name + ' × ' + a.sample.qty + ' ' + a.sample.unit : '',
          order ? shipmentDay(order)! : '',
          a.client.nextDate,
        ],
        links: order ? [docLink(order)] : [],
      }))
  return {
    title: mode,
    first: 'Клиент',
    rows,
    columns: tasks
      ? [
          ['Дата', 'date'],
          ['Время', 'text'],
          ['Действие', 'text'],
          ['Этап', 'text'],
          ['Контакт', 'text'],
          ['Телефон', 'text'],
        ]
      : [
          ['Дата', 'date'],
          ['Итог', 'text'],
          ['Образец', 'text'],
          ['Купили', 'date'],
          ['След. контакт', 'date'],
        ],
    explanation:
      'Конверсия — доля клиентов, которым отгрузили тот же товар с даты выдачи образца. Учитываются покупки вплоть до сегодняшнего дня. Задачи включают текущие и просроченные независимо от периода.',
    stats: [
      {
        label: 'Контакты',
        value: String(s.activities.length),
        hint: 'Клиентов · ' + new Set(s.activities.map((a) => a.client.id)).size,
      },
      { label: 'Выдано проб', value: String(trial.length), hint: 'Клиентов · ' + buyers.size },
      {
        label: 'Купили после пробы',
        value: buyers.size ? Math.round((converted.size * 100) / buyers.size) + '%' : '—',
        hint: converted.size + ' из ' + buyers.size + ' клиентов',
      },
      {
        label: 'Задачи на сегодня',
        value: String(todo.filter((c) => c.nextDate === s.today).length),
        hint: 'Просрочено · ' + todo.filter((c) => c.nextDate < s.today).length,
      },
    ],
  }
}

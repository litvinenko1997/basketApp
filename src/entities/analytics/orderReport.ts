import { orderAmount } from '@/entities/orders/orderAmount'
import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { docLink } from '@/entities/analytics/docLink'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { isOpen } from '@/entities/orders/isOpen'
import { posted } from '@/entities/orders/posted'
import { within } from '@/shared/lib/within'
import { day } from '@/shared/lib/day'
import { orderMilestones } from '@/entities/orders/orderMilestones'
import { balance } from '@/entities/orders/balance'
export function orderReport(s: AnalyticsScope, mode: string): Report {
  const list = s.orders.filter((o) =>
    mode === 'Все в работе'
      ? isOpen(o)
      : mode === 'Дата отгрузки'
        ? !!shipmentDay(o) && within(shipmentDay(o)!, s.period)
        : within(
            mode === 'Факт и план'
              ? (shipmentDay(o) ?? o.date)
              : mode === 'Дата создания'
                ? (o.createdOn ?? day(0, new Date(o.created)))
                : o.date,
            s.period,
          ),
  )
  const pending = list.filter((o) => isOpen(o) && posted(o)),
    late = pending.filter((o) => o.date < s.today),
    shipped = list.filter(shipmentDay)
  const rows: ReportRow[] = list.map((o) => {
    const date = shipmentDay(o)
    const group = date
      ? date > o.date
        ? 'С опозданием'
        : date < o.date
          ? 'Досрочно'
          : 'В срок'
      : isOpen(o) && posted(o)
        ? o.date < s.today
          ? 'Срок прошёл'
          : 'К отгрузке'
        : o.status
    return {
      id: o.id,
      title: o.buyer.name,
      note: '№ ' + o.number + ' · ' + o.buyer.address,
      group,
      href: '#/orders/' + o.id,
      values: [
        orderAmount(o),
        group,
        o.date,
        date ?? '',
        o.status,
        posted(o) ? Math.max(0, balance(o)) : 0,
        o.createdOn ?? day(0, new Date(o.created)),
        o.lines.length,
        orderMilestones(o).last,
      ],
      links: [docLink(o), { href: '#/clients/' + o.clientId, label: o.buyer.name, value: 'Клиент' }],
    }
  })
  return {
    title: mode,
    first: 'Заявка',
    rows,
    columns: [
      ['Сумма', 'rub'],
      ['Исполнение', 'text'],
      ['План', 'date'],
      ['Факт', 'date'],
      ['Статус', 'text'],
      ['Осталось', 'rub'],
      ['Создана', 'date'],
      ['Позиций'],
      ['Последняя оплата', 'date'],
    ],
    sumColumns: [0, 5],
    explanation:
      'Суммы заявок учитывают зачтённые возвраты. План и факт сравниваются по дням. В работе учитываются подтверждённые заявки, включая предоплату. Черновики и отмены видны отдельно.' +
      (mode === 'Все в работе' ? ' Здесь показаны все открытые заявки независимо от периода.' : ''),
    stats: [
      {
        label: 'К отгрузке · ' + pending.length,
        value: money(sum(pending.map((o) => orderAmount(o)))),
        hint: 'Без черновиков',
      },
      {
        label: 'Срок прошёл · ' + late.length,
        value: money(sum(late.map((o) => orderAmount(o)))),
        hint: 'Ещё не отгружены',
      },
      {
        label: 'Выполнено · ' + shipped.length,
        value: money(sum(shipped.map((o) => orderAmount(o)))),
        hint: 'Вовремя или раньше · ' + shipped.filter((o) => shipmentDay(o)! <= o.date).length,
      },
      {
        label: 'Черновики / отмены',
        value:
          list.filter((o) => o.status === 'Черновик').length +
          ' / ' +
          list.filter((o) => o.status === 'Отменён').length,
        hint: 'Всего заявок · ' + list.length,
      },
    ],
  }
}

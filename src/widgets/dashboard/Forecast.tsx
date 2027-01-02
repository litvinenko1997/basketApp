import { orderAmount } from '@/entities/orders/orderAmount'
import { useData } from '@/shared/db/useData'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { income } from '@/entities/metrics/income'
import { shiftDate } from '@/shared/lib/shiftDate'
import { isOpen } from '@/entities/orders/isOpen'
import { posted } from '@/entities/orders/posted'
import { shortDate } from '@/shared/lib/shortDate'
import { BadgePercent, CalendarClock, ChartNoAxesCombined, ChevronRight } from 'lucide-react'
export function Forecast({ revenue, cash, gross }: { revenue: number; cash: number; gross: number }) {
  const { orders, settings, today } = useData()
  const week = shiftDate(today, 7),
    upcoming = orders.filter((o) => posted(o) && isOpen(o) && o.date >= today && o.date <= week)
  const pending = sum(upcoming.map((o) => orderAmount(o))),
    rate = settings.commission ?? 0
  return (
    <section className="panel forecast">
      <div>
        <span>
          <BadgePercent />
          Доход торгового
        </span>
        <strong>{money(income(revenue, rate))}</strong>
        <small>
          {rate ? (
            rate.toLocaleString('ru-RU') + '% × ' + money(revenue)
          ) : (
            <a href="#/profile/sales" className="link">
              Указать процент <ChevronRight />
            </a>
          )}
        </small>
      </div>
      <div>
        <span>
          <CalendarClock />К отгрузке
        </span>
        <strong>{money(pending)}</strong>
        <small>На сегодня и 7 дней · {upcoming.length}</small>
      </div>
      <div>
        <span>
          <ChartNoAxesCombined />
          Факт + заявки
        </span>
        <strong>{money(sum([revenue, pending]))}</strong>
        <small>План до {shortDate(week, false)} включительно</small>
      </div>
      <small className="wide">
        Оплаты отгруженных заказов ·{' '}
        {settings.deductReturns ? 'с учётом возвратов' : 'без вычета возвратов'}
      </small>
      {(cash > 0 || upcoming.length > 0) && (
        <details className="wide">
          <summary>Расчёт и ближайшие заявки</summary>
          <div className="item">
            Отгружено за период<b>{money(gross)}</b>
          </div>
          <div className="item">
            По актам возврата<b>{money(cash)}</b>
          </div>
          {[...upcoming]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((o) => (
              <a href={'#/orders/' + o.id} key={o.id} className="item">
                <span>
                  {shortDate(o.date, false)} · {o.buyer.name}
                </span>
                <b>{money(orderAmount(o))}</b>
              </a>
            ))}
        </details>
      )}
    </section>
  )
}

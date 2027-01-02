import { orderAmount } from '@/entities/orders/orderAmount'
import { useData } from '@/shared/db/useData'
import { useState } from 'react'
import { inactiveSince } from '@/entities/clients/inactiveSince'
import { overdueDelivery } from '@/entities/orders/overdueDelivery'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { dueDate } from '@/entities/orders/dueDate'
import { outstanding } from '@/entities/orders/outstanding'
import { MonthlyPlan } from '@/widgets/dashboard/MonthlyPlan'
import { ControlList } from '@/widgets/dashboard/ControlList'
import { Truck, Wallet, UserRoundClock, ChevronDown } from 'lucide-react'
import { sum } from '@/shared/lib/sum'
import { money } from '@/shared/lib/money'
export function SalesControl() {
  const { orders, clients, settings, today, returns } = useData()
  const [tab, open] = useState(-1)
  const days = settings.inactivityDays ?? 30
  const absence = inactiveSince(orders, today, days)
  const waiting = clients.filter((c) => absence.has(c.id))
  const late = orders.filter((o) => overdueDelivery(o, today))
  const debt = orders.filter((o) => shipmentDay(o) && dueDate(o) < today && outstanding(o, returns) > 0)
  const options = [
    {
      label: 'Не отгружено',
      count: late.length,
      Icon: Truck,
      note: late.length ? money(sum(late.map((o) => orderAmount(o)))) : 'За прошлые дни',
    },
    {
      label: 'Просрочено',
      count: debt.length,
      Icon: Wallet,
      note: debt.length ? money(sum(debt.map((o) => outstanding(o, returns)))) : 'По оплатам',
    },
    { label: 'Без заказов', count: waiting.length, Icon: UserRoundClock, note: 'От ' + days + ' дн.' },
  ]
  return (
    <section className="panel controlPanel" aria-label="Контроль продаж">
      <MonthlyPlan />
      <div className="signals">
        {options.map(({ Icon, label, count, note }, i) => (
          <button
            key={i}
            className={'signal ' + (tab === i ? 'on' : '')}
            disabled={!count}
            aria-expanded={tab === i}
            onClick={() => open(tab === i ? -1 : i)}
          >
            <span>
              <Icon />
              {label}
            </span>
            <b className={count ? 'warning' : ''}>
              {count}
              {count > 0 && <ChevronDown />}
            </b>
            <small>{note}</small>
          </button>
        ))}
      </div>
      {tab >= 0 && options[tab]?.count > 0 && (
        <ControlList
          tab={tab}
          clients={waiting}
          orders={tab === 0 ? late : debt}
          returns={returns}
          absence={absence}
          today={today}
        />
      )}
    </section>
  )
}

import { useData } from '@/shared/db/useData'
import { followUps } from '@/entities/clients/followUps'
import { shortDate } from '@/shared/lib/shortDate'
import { PhoneCall, ChevronRight } from 'lucide-react'
export function Reminders() {
  const { clients, today } = useData(),
    tasks = followUps(clients, today)
  if (!tasks.length) return null
  return (
    <section className="panel stack reminders">
      <h3>Связаться с клиентами · {tasks.length}</h3>
      {tasks.map((c) => (
        <a href={'#/clients/' + c.id} className="item" key={c.id}>
          <PhoneCall />
          <div className="grow">
            <b>{c.name}</b>
            <small>{c.nextAction}</small>
          </div>
          <b className={c.nextDate < today ? 'danger' : ''}>
            {c.nextDate < today ? shortDate(c.nextDate) : 'Сегодня'} {c.nextTime}
          </b>
          <ChevronRight />
        </a>
      ))}
    </section>
  )
}

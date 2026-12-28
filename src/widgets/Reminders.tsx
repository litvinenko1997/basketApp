import { useData } from '@/shared/db/useData'
import { visitQueue } from '@/entities/clients/visitQueue'
import { PhoneCall, ChevronRight } from 'lucide-react'
export function Reminders() {
  const { clients, orders, today } = useData(),
    tasks = visitQueue(clients, orders, today)
  if (!tasks.length) return null
  return (
    <a href="#/clients" className="panel item row wrap visitSignal">
      <PhoneCall size={16} />
      <div className="grow">
        <b>Связаться с клиентами · {tasks.length}</b>
        <small>
          {tasks
            .slice(0, 3)
            .map((t) => t.client.name)
            .join(' · ')}
          {tasks.length > 3 ? ' …' : ''}
        </small>
      </div>
      <ChevronRight size={16} />
    </a>
  )
}

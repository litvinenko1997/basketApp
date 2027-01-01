import {contactTime} from '@/entities/clients/contactTime'
import { Client } from '@/types/Client'
import { db } from '@/shared/db/db'
import { VisitFields } from './VisitFields'
import { visitValues } from './visitValues'
import { task } from '@/shared/lib/task'
import { visitsToday } from '@/entities/clients/visitsToday'
import { shiftDate } from '@/shared/lib/shiftDate'
import { shortDate } from '@/shared/lib/shortDate'
import { useData } from '@/shared/db/useData'
export function VisitSchedule({ client: c }: { client: Client }) {
  const { today } = useData()
  const base = c.visitStart && c.visitStart > today ? c.visitStart : shiftDate(today, 1)
  let next = ''
  if (c.schedule !== 'По договорённости') {
    for (let i = 0; i < 366; i++) {
      const d = shiftDate(base, i)
      if (visitsToday([c], d).length) {
        next = d
        break
      }
    }
  }
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        void task(async () => {
          const settings = visitValues(data)
          await db.transaction('rw', db.clients, async () => {
            const current = await db.clients.get(c.id)
            if (!current) throw Error('Клиент удалён')
            await db.clients.put(Client.parse({ ...current, ...settings }))
          })
        }, 'График сохранён')
      }}
    >
      <div className="row spread wrap">
        <h3>Звонки и визиты</h3>
        {next && <small>Следующий по графику · {shortDate(next)} · {contactTime(c,next)} мск</small>}
      </div>
      <div className="fields">
        <VisitFields client={c} />
      </div>
      <div>
        <button className="tint">Сохранить график</button>
      </div>
    </form>
  )
}

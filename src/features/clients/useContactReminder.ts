import { useEffect } from 'react'
import type { Client } from '@/types/Client'
import { notify } from '@/shared/lib/notify'
import { day } from '@/shared/lib/day'
export function useContactReminder(clients: Client[]) {
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date()
      const hhmm = now.toTimeString().slice(0, 5)
      const due = clients.filter((c) => c.nextDate === day() && c.nextTime === hhmm)
      if (!due.length) return
      const key = 'basket.reminder.' + day() + hhmm
      if (sessionStorage.getItem('basket.lastReminder') === key) return
      sessionStorage.setItem('basket.lastReminder', key)
      notify(
        due.length === 1
          ? due[0].name + ' · ' + due[0].nextAction
          : 'Пора связаться с клиентами: ' + due.length,
      )
    }, 15000)
    return () => clearInterval(timer)
  }, [clients])
}

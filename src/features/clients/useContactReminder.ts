import {visitQueue} from '@/entities/clients/visitQueue'
import type {Order} from '@/types/Order'
import { useEffect } from 'react'
import type { Client } from '@/types/Client'
import { notify } from '@/shared/lib/notify'

export function useContactReminder(clients: Client[],orders:Order[]) {
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date(Date.now()+10800000).toISOString()
const hhmm=now.slice(11,16), date=now.slice(0,10)
const due=visitQueue(clients,orders,date).filter(row=>row.time===hhmm)
if(!due.length)return
      const key = 'basket.reminder.' + date + hhmm
      if (sessionStorage.getItem('basket.lastReminder') === key) return
      sessionStorage.setItem('basket.lastReminder', key)
      notify(
        due.length === 1
          ? due[0].client.name + ' · ' + due[0].reason
          : 'Пора связаться с клиентами: ' + due.length,
      )
    }, 15000)
    return () => clearInterval(timer)
  }, [clients, orders])
}

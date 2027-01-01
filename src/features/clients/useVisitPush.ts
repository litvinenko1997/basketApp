import { useEffect, useState, useRef } from 'react'
import type { Data } from '@/types/Data'
import { pushApi } from './pushApi'
import { notify } from '@/shared/lib/notify'
export function useVisitPush(enabled: boolean, data?: Pick<Data, 'clients' | 'orders'> | null) {
  const [revision, bump] = useState(0)
  const saved = useRef('')
  const pending = useRef(Promise.resolve())
  useEffect(() => {
    const abort = new AbortController()
    window.addEventListener(
      'basket:push',
      () => {
        saved.current = ''
        bump((n) => n + 1)
      },
      { signal: abort.signal },
    )
    return () => abort.abort()
  }, [])
  useEffect(() => {
    if (!enabled || !data || localStorage.getItem('basket.push') !== 'admin') return
    let active = true,
      timer: ReturnType<typeof setTimeout>
    const clients = data.clients
      .filter((c) => c.nextDate || c.schedule !== 'По договорённости')
      .map(
        ({
          id,
          name,
          stage,
          schedule,
          created,
          hours,
          visitStart,
          visitTime,
          visitLead,
          visitInterval,
          weekdays,
          visitType,
          nextDate,
          nextTime,
          nextAction,
          activities,
        }) => ({
          id,
          name,
          stage,
          schedule,
          created,
          hours,
          visitStart,
          visitTime,
          visitLead,
          visitInterval,
          weekdays,
          visitType,
          nextDate,
          nextTime,
          nextAction,
          activities: activities
            .filter((a) => a.visitDate)
            .map(({ visitDate, deliveryDate, postponedTo, result }) => ({
              visitDate,
              deliveryDate,
              postponedTo,
              result,
            })),
        }),
      )
    const ids = new Set(clients.map((c) => c.id))
    const orders = data.orders
      .filter(
        (o) =>
          ids.has(o.clientId) && o.date >= new Date(Date.now() - 86400000).toISOString().slice(0, 10),
      )
      .map(({ clientId, date, status }) => ({ clientId, date, status }))
    const signature = JSON.stringify({ clients, orders })
    pending.current = pending.current
      .then(async () => {
        if (!active || saved.current === signature) return
        await pushApi('PUT', { clients, orders })
        saved.current = signature
      })
      .catch(() => {
        if (active) {
          notify('Не удалось обновить напоминания о визитах. Повторим через минуту.', true)
          timer = setTimeout(() => bump((n) => n + 1), 60000)
        }
      })
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [data, enabled, revision])
}

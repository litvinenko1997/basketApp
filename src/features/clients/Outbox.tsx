import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { attempts } from './portalCache'
import { sendPortalRequest } from './sendPortalRequest'
import { notify } from '@/shared/lib/notify'
export function Outbox({
  session,
  onSent,
}: {
  session: string
  onSent: (request: Awaited<ReturnType<typeof sendPortalRequest>>) => void
}) {
  const entries =
    useLiveQuery(async () => {
      const keys = await attempts
        .where(':id')
        .startsWith(session + '/api/client-')
        .primaryKeys()
      const rows = await attempts.bulkGet(keys)
      return rows
        .flatMap((r, i) => (r?.created ? [{ ...r, created: r.created, key: keys[i] }] : []))
        .sort((a, b) => a.created - b.created)
    }, [session]) ?? []
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)
  const lock = useRef(false)
  const actions = {
    wake: () => setTick((n) => n + 1),
    run: async (only?: string) => {
      if (!navigator.onLine) {
        if (only) notify('Нет подключения к интернету', true)
        return
      }
      if (lock.current) return
      lock.current = true
      setBusy(true)
      try {
        for (const r of entries) {
          if (only ? r.nonce !== only : r.error || (!r.queued && Date.now() - r.created < 60000))
            continue
          if (localStorage.getItem('basket.session') !== session) break
          try {
            const result = await sendPortalRequest(
              r.key.startsWith(session + '/api/client-orders')
                ? '/api/client-orders'
                : '/api/client-returns',
              JSON.parse(r.body),
              r.nonce,
            )
            if (localStorage.getItem('basket.session') === session) onSent(result)
          } catch (e) {
            if (only && e instanceof Error) notify(e.message, true)
          }
        }
      } finally {
        lock.current = false
        setBusy(false)
      }
    },
  }
  const pending = entries.filter((r) => !r.error)
  const signature = pending.map((r) => r.nonce + String(!!r.queued)).join()
  useEffect(() => {
    if (!signature) return
    const wake = actions.wake
    const timer = setTimeout(wake, Math.min(120000, 3000 * 2 ** Math.min(tick, 5)))
    window.addEventListener('online', wake)
    if (tick || pending.some((r) => r.queued)) void actions.run()
    return () => {
      clearTimeout(timer)
      window.removeEventListener('online', wake)
    }
  }, [signature, tick])
  const queued = entries.filter((r) => r.queued || Date.now() - r.created >= 60000)
  if (!queued.length) return null
  return (
    <section className="panel stack">
      <strong>Ожидают подтверждения · {queued.length}</strong>
      <small>
        {queued.some((r) => r.error)
          ? 'Заявки с ошибкой требуют проверки. Их можно повторить вручную или убрать.'
          : 'Отправим при подключении, пока кабинет открыт. Дата доставки проверяется при приёме.'}
      </small>
      {queued.map((r) => {
        const data = JSON.parse(r.body)
        return (
          <div className="stack" key={r.nonce}>
            <small>
              {data.orderId ? 'Возврат' : 'Заявка'} · {new Date(r.created).toLocaleString('ru-RU')} ·
              позиций {data.items.length}
            </small>
            {r.error && <small role="alert">{r.error}</small>}
            <div className="row wrap">
              <button disabled={busy} onClick={() => void actions.run(r.nonce)}>
                Повторить отправку
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm('Убрать из очереди? Это не отменит заявку, если она уже принята сервером.')
                  )
                    void attempts.delete(r.key)
                }}
              >
                Убрать
              </button>
            </div>
          </div>
        )
      })}
    </section>
  )
}

import { portalUrl } from './portalUrl'
import { signOut } from '@/features/auth/signOut'
import { notify } from '@/shared/lib/notify'

export function portalEvents(
  auth: { key: string } | { clientId: string; sessionId: string },
  refresh: () => Promise<void | boolean>,
) {
  let socket: WebSocket | undefined
  let stopped = false,
    busy = false,
    dirty = false,
    delay = 1500
  let timer: ReturnType<typeof setTimeout>
  let timeout: ReturnType<typeof setTimeout>
  let warning: ReturnType<typeof setTimeout> | undefined
  let retry: ReturnType<typeof setTimeout>
  let failures = 0
  let warned = false
  const abort = new AbortController()
  const events = {
    update: async () => {
      dirty = true
      if (busy) return
      busy = true
      try {
        while (dirty && !stopped) {
          dirty = false
          clearTimeout(retry)
          const loaded = await refresh().catch(() => false)
          if (loaded === false && !stopped && !dirty && failures < 5) {
            retry = setTimeout(events.update, 3000 * 2 ** failures++)
          } else if (loaded !== false) failures = 0
        }
      } finally {
        busy = false
      }
    },
    connect: () => {
      if (stopped || socket || !navigator.onLine) return
      clearTimeout(timer)
      const ws = new WebSocket(portalUrl().replace(/^https:/, 'wss:') + '/api/events')
      socket = ws
      timeout = setTimeout(() => ws.close(), 12000)
      ws.onopen = () => ws.send(JSON.stringify(auth))
      ws.onmessage = ({ data }) => {
        if (stopped) return
        if (data === 'ready') {
          clearTimeout(timeout)
          clearTimeout(warning)
          warning = undefined
          if (warned) notify('Связь с сервисом заявок восстановлена.')
          warned = false
          delay = 1500
        }
        if ('key' in auth && (data === 'ready' || data === 'returns'))
          window.dispatchEvent(new Event('basket:returns'))
        if (data === 'ready' || data === 'history' || data === 'orders') void events.update()
      }
      ws.onclose = ({ code }) => {
        clearTimeout(timeout)
        socket = undefined
        if (stopped) return
        if (code === 4003) {
          clearTimeout(warning)
          stopped = true
          if ('clientId' in auth) signOut('Доступ клиента отозван')
          else if (auth.key.startsWith('adm_'))
            void signOut('Сессия администратора завершена. Войдите снова.')
          else notify('Проверьте доступ к сервису заявок в профиле', true)
          return
        }
        if (delay === 1500) {
          warning = setTimeout(() => {
            warned = true
            notify('Связь с сервисом заявок прервалась. Восстанавливаем подключение.', true)
          }, 10000)
        }
        if (navigator.onLine && delay === 1500) void events.update()
        timer = setTimeout(events.connect, delay)
        delay = Math.min(120000, delay * 2)
      }
    },
  }
  window.addEventListener(
    'online',
    () => {
      failures = 0
      if (socket?.readyState === WebSocket.OPEN) void events.update()
      else events.connect()
    },
    { signal: abort.signal },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (!document.hidden) {
        if (socket?.readyState === WebSocket.OPEN) void events.update()
        else events.connect()
      }
    },
    { signal: abort.signal },
  )
  events.connect()
  return () => {
    stopped = true
    abort.abort()
    clearTimeout(retry)
    clearTimeout(timer)
    clearTimeout(timeout)
    clearTimeout(warning)
    socket?.close()
  }
}

import 'fake-indexeddb/auto'
import { afterEach, expect, test, vi } from 'vitest'
import { portalEvents } from '@/features/clients/portalEvents'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('Нет фонового опроса. Новое событие во время загрузки обрабатывается после неё', async () => {
  vi.useFakeTimers()
  const browser = new EventTarget()
  vi.stubGlobal('window', browser)
  vi.stubGlobal('document', browser)
  vi.stubGlobal('navigator', { onLine: true })
  const send = vi.fn()
  let socket!: WebSocket
  vi.stubGlobal(
    'WebSocket',
    class {
      constructor() {
        socket = this as unknown as WebSocket
      }
      send = send
      close = vi.fn()
    },
  )
  let finish!: () => void
  const load = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    .mockResolvedValue(undefined)
  const stop = portalEvents({ key: 'test' }, load)
  socket.onopen?.(new Event('open'))
  expect(send).toHaveBeenCalledWith(JSON.stringify({ key: 'test' }))
  const event = (data: string) => socket.onmessage?.(new MessageEvent('message', { data }))
  event('ready')
  event('orders')
  event('orders')
  expect(load).toHaveBeenCalledTimes(1)
  finish()
  await vi.advanceTimersByTimeAsync(180000)
  expect(load).toHaveBeenCalledTimes(2)
  event('orders')
  expect(load).toHaveBeenCalledTimes(3)
  stop()
  event('orders')
  expect(load).toHaveBeenCalledTimes(3)
})

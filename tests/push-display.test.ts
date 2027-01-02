import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, test, vi } from 'vitest'

test('Браузер показывает событие в заголовке и подробности в тексте', async () => {
  const showNotification = vi.fn().mockResolvedValue(undefined)
  const listeners: Record<string, (event: unknown) => void> = {}
  const self = {
    registration: { scope: 'https://test.example/app/', showNotification },
    addEventListener: (key: string, fn: (event: unknown) => void) => {
      listeners[key] = fn
    },
  }
  runInNewContext(readFileSync('public/push.js', 'utf8'), { self, URL })
  const send = (data: unknown) =>
    new Promise<void>((resolve) => listeners.push({ data, waitUntil: resolve }))
  await send({
    json: () => ({ body: 'Возврат отклонён\nПричина отказа · Истёк срок возврата', route: '#/returns' }),
  })
  expect(showNotification).toHaveBeenCalledWith(
    'Возврат отклонён',
    expect.objectContaining({
      body: 'Причина отказа · Истёк срок возврата',
      data: { route: '#/returns' },
    }),
  )
  await send({
    json: () => {
      throw Error()
    },
    text: () => 'Заказ № З-123 · Оплачен',
  })
  expect(showNotification).toHaveBeenLastCalledWith('Заказ № З-123 · Оплачен', expect.anything())
})

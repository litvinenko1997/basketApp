import { test, expect } from '@playwright/test'
test('Разрешение включает push для клиента, отключение сохраняется', async ({ page, context }) => {
  await context.grantPermissions(['notifications'])
  const calls: string[] = []
  await page.addInitScript(() => {
    localStorage.setItem('basket.session', 'user:client:550e8400-e29b-41d4-a716-446655440000')
    Object.defineProperty(PushManager.prototype, 'getSubscription', {
      value: async () => ({
        endpoint: 'https://fcm.googleapis.com/fcm/send/test',
        unsubscribe: async () => true,
      }),
    })
  })
  await page.routeWebSocket('wss://*.workers.dev/**', (socket) =>
    socket.onMessage(() => socket.send('ready')),
  )
  await page.route('**/api/client-data', (r) =>
    r.fulfill({ json: { clientId: 'client', products: [], orders: [], returns: [], requests: [] } }),
  )
  await page.route('**/api/push', async (r) => {
    expect(r.request().headers()['x-client-id']).toBe('client')
    calls.push(r.request().method())
    await r.fulfill({ json: { ok: true } })
  })
  await page.goto('./#/profile')
  const disable = page.getByRole('button', { name: 'Отключить уведомления' })
  await expect(disable).toBeVisible({ timeout: 15000 })
  expect(calls).toEqual(['POST'])
  await disable.click()
  await expect(page.getByText('Выключены', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Выключены', { exact: true })).toBeVisible()
  expect(calls).toEqual(['POST', 'DELETE'])
  await page.getByRole('button', { name: 'Включить уведомления' }).click()
  await expect(disable).toBeVisible()
  expect(calls).toEqual(['POST', 'DELETE', 'POST'])
  await page.getByRole('button', { name: 'Проверить доставку' }).click()
  await expect.poll(() => calls.length).toBe(4)
  const cdp = await context.newCDPSession(page)
  let registrationId = ''
  cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
    registrationId = registrations.find((r) => !r.isDeleted)?.registrationId || registrationId
  })
  await cdp.send('ServiceWorker.enable')
  await expect.poll(() => registrationId).not.toBe('')
  await cdp.send('ServiceWorker.deliverPushMessage', {
    registrationId,
    origin: new URL(page.url()).origin,
    data: JSON.stringify({ body: 'Проверка', route: '#/profile' }),
  })
  await expect(page.getByText('Проверка пройдена. Браузер получил уведомление.')).toBeVisible()
})

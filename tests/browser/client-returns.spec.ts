import { expect, test } from '@playwright/test'

test('клиент открывает возвраты без фильтра клиентов', async ({ page }) => {
  const runtimeErrors: string[] = []
  page.on('pageerror', (error) => runtimeErrors.push(error.message))
  await page.addInitScript(() => {
    localStorage.setItem('basket.session', 'user:client:550e8400-e29b-41d4-a716-446655440000')
  })
  await page.route('**/api/client-data', (route) =>
    route.fulfill({
      json: {
        clientId: 'client',
        products: [],
        orders: [],
        returns: [],
        requests: [],
        returnRequests: [],
      },
    }),
  )

  await page.routeWebSocket('wss://*.workers.dev/**', (socket) =>
    socket.onMessage(() => socket.send('ready')),
  )
  await page.route('**/api/client-orders', (r) => r.fulfill({ json: { requests: [] } }))
  await page.route('**/api/client-returns', (r) => r.fulfill({ json: { requests: [] } }))
  await page.route('**/api/publish', (r) => r.fulfill({ json: r.request().postDataJSON() }))
  await page.goto('./')
  await page.getByRole('link', { name: 'Возвраты', exact: true }).click()

  await expect(page.getByRole('button', { name: 'Добавить возврат' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Решение по возврату' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Период возвратов' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Клиент возврата' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Акты · 0' })).toBeVisible()
  await page.getByRole('button', { name: 'Добавить возврат' }).click()
  await expect(page.getByRole('status')).toContainText('нет накладных')
  expect(runtimeErrors).toEqual([])
})

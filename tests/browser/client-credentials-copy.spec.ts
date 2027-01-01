import { expect, test } from '@playwright/test'
import { login } from './login'

test('управляет доступом, копирует данные и показывает фото товара в каталоге', async ({ page }) => {
  let users: Record<string, unknown>[] = []
  await page.route('**/api/users', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: { users } })
      return
    }
    if (route.request().method() === 'PUT') {
      const account = route.request().postDataJSON() as Record<string, unknown>
      users = [...users.filter((user) => user.clientId !== account.clientId), account]
      await route.fulfill({ json: account })
      return
    }
    await route.fulfill({ status: 405, json: { error: 'Метод не поддерживается' } })
  })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (value: string) => {
          localStorage.setItem('copied-credentials', value)
          return Promise.resolve()
        },
      },
    })
  })
  await page.routeWebSocket('wss://*.workers.dev/**', (socket) =>
    socket.onMessage(() => socket.send('ready')),
  )
  await page.route('**/api/client-orders', (r) => r.fulfill({ json: { requests: [] } }))
  await page.route('**/api/client-returns', (r) => r.fulfill({ json: { requests: [] } }))
  await page.route('**/api/publish', (r) => r.fulfill({ json: r.request().postDataJSON() }))
  await page.route('**/api/client-data', (r) => r.fulfill({ json: r.request().postDataJSON() }))
  await page.goto('./')
  await login(page)
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('basket-sales-v1')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const database = request.result
          const transaction = database.transaction(['settings', 'products'], 'readwrite')
          const settings = transaction.objectStore('settings')
          const device = settings.get('device')
          device.onsuccess = () =>
            settings.put({ ...device.result, id: 'device', portalKey: 'test-key' })
          transaction.objectStore('products').put({
            id: 'access-photo-test',
            sku: '',
            name: 'Фото товара',
            category: 'Тестовая категория',
            unit: 'шт.',
            price: 100,
            vat: 0,
            pack: 1,
            stockMode: 'tracked',
            stock: 10,
            active: true,
            photo:
              'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
            barcode: '',
            manufacturer: '',
            description: '',
            produced: '',
            expires: '',
            shelfDays: 0,
            minimum: 0,
          })
          transaction.oncomplete = () => {
            database.close()
            resolve()
          }
          transaction.onerror = () => reject(transaction.error)
        }
      }),
  )
  await page.reload()
  await page.locator('nav a[href="#/clients"]').click()
  await page.getByRole('link', { name: 'Новый клиент' }).first().click()
  await expect(page).toHaveURL(/#\/clients\/new$/)
  await expect(page.locator('[name=name]')).toBeVisible()
  for (const [name, value] of Object.entries({
    name: 'Copy test',
    outlet: 'Copy test',
    contact: 'Test',
    phone: '00000000',
    locality: 'Locality',
    street: 'Street',
    house: '1',
  }))
    await page.locator('[name=' + name + ']').fill(value)
  await page.getByText('Сохранить клиента').click()
  await page.locator('.clientCard a[href^="#/clients/"]').click()
  await expect(page.locator('body')).not.toHaveAttribute('data-busy', 'true')
  await page.getByLabel('Создать логин и пароль').click()
  await expect.poll(() => users.length).toBe(1)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByLabel('Настроить доступ клиента').click()
  const dialog = page.getByRole('dialog', { name: 'Доступ клиента' })
  await expect(dialog.getByRole('region', { name: 'Данные доступа клиента' })).toBeVisible()
  await expect(dialog.getByRole('img', { name: 'Фото товара' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Сохранить каталог' })).toBeInViewport()

  const credentials = await dialog.locator('.clientAccessCredentials dd').allTextContents()
  await dialog.getByLabel('Скопировать данные доступа').click()
  const copied = await page.evaluate(() => localStorage.getItem('copied-credentials'))

  expect(credentials).toHaveLength(2)
  expect(copied).toBe(
    `Логин: ${credentials[0]}\nПароль: ${credentials[1]}\nСсылка для входа: https://litvinenko1997.github.io/basketApp/`,
  )

  const clientId = new URL(page.url()).hash.split('/').pop()!
  await dialog.getByRole('button', { name: 'Сохранить каталог' }).click()
  await expect(dialog).toHaveCount(0)
  const access = await page.evaluate(
    (id) =>
      new Promise<{
        categories?: unknown
        productIds?: unknown
        exchangeWindowDays?: unknown
      }>((resolve, reject) => {
        const request = indexedDB.open('basket-sales-v1')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const database = request.result
          const transaction = database.transaction('clients')
          const client = transaction.objectStore('clients').get(id)
          client.onsuccess = () => {
            database.close()
            resolve({
              categories: client.result?.portalCatalogCategories,
              productIds: client.result?.portalCatalogProductIds,
              exchangeWindowDays: client.result?.exchangeWindowDays,
            })
          }
          client.onerror = () => reject(client.error)
        }
      }),
    clientId,
  )
  expect(Array.isArray(access.categories)).toBe(true)
  expect(Array.isArray(access.productIds)).toBe(true)
  expect(access.exchangeWindowDays).toBe(5)
})

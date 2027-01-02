import { test, expect } from '@playwright/test'
import { login } from './login'

test.use({
  serviceWorkers: 'block',
  permissions: ['geolocation'],
  geolocation: { latitude: 45, longitude: 42 },
})
test('Доставка по GPS · 30 точек, два адреса, пропуски и карта', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.clock.setFixedTime(new Date(2026, 6, 1, 11))
  await page.goto('./')
  await login(page)
  await page.locator('nav a[href="#/catalog"]').click()
  for (const [index, product] of [
    { name: 'Хлеб', sku: 'Х-01' },
    { name: 'Молоко', sku: 'М-01' },
  ].entries()) {
    await page.getByRole('link', { name: 'Новый товар' }).click()
    await page.locator('[name=name]').fill(product.name)
    await page.locator('[name=sku]').fill(product.sku)
    await page.locator('[name=price]').fill('100')
    if (index === 0) {
      await page.locator('select[name=category]').selectOption('__add_category__')
      await page.locator('input[name=category]').fill('Выпечка')
    } else await page.locator('select[name=category]').selectOption('Выпечка')
    await page.locator('[name=stockMode]').selectOption('daily')
    await page.getByText('Сохранить товар').click()
  }
  await page.locator('nav a[href="#/clients"]').click()
  await page.getByRole('link', { name: 'Новый клиент' }).click()
  for (const [key, value] of Object.entries({
    name: 'Пекарня',
    outlet: 'Точка',
    contact: 'Ирина',
    phone: '00000000',
    locality: 'Калуга',
    street: 'Лесная',
    house: '1',
  }))
    await page.locator('[name=' + key + ']').fill(value)
  await page.getByText('Сохранить клиента').click()
  await page.locator('.clientCard .primary').click()
  await expect(page.locator('[name=term]')).toHaveValue('При получении')
  await page.getByLabel('Все категории').click()
  await page.getByLabel('Все категории').selectOption({ label: 'Выпечка' })
  await expect(page.locator('.orderForm')).toBeVisible()
  await page.getByLabel('Все категории').selectOption('')
  await page.getByLabel('Добавить Хлеб').click()
  await page.getByLabel('Добавить Молоко').click()
  await page.getByLabel('Увеличить Молоко').click()
  await page.getByText('Подтвердить заказ').click()
  await expect(page.getByRole('button', { name: 'Отгрузить' })).toBeVisible()

  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('basket-sales-v1')
        req.onsuccess = () => {
          const db = req.result,
            tx = db.transaction(['clients', 'orders'], 'readwrite')
          const clients = tx.objectStore('clients'),
            orders = tx.objectStore('orders')
          const c = clients.getAll(),
            o = orders.getAll()
          o.onsuccess = () => {
            const client = c.result[0],
              order = o.result[0]
            clients.clear()
            orders.clear()
            for (let n = 1; n <= 36; n++) {
              const id = crypto.randomUUID(),
                name = 'Точка ' + n,
                address = 'Улица ' + n,
                gps = '45, ' + (42 + n / 100)
              clients.put({
                ...client,
                id,
                name,
                address,
                gps: n === 31 ? '45' : n === 1 ? '46,41' : n === 32 ? '45,42.01' : gps,
                addresses: n === 1 ? [{ id: 'alt', label: 'Склад', address: 'Склад 1', gps }] : [],
              })
              orders.put({
                ...order,
                id: crypto.randomUUID(),
                date: n === 36 ? '2026-07-02' : '2026-07-01',
                clientId: id,
                number: 'N' + n,
                buyer: { ...order.buyer, name, address: n === 1 ? 'Склад 1' : address },
                status:
                  n === 33
                    ? 'Черновик'
                    : n === 34
                      ? 'Отменён'
                      : n === 35
                        ? 'Отгружен'
                        : n === 2
                          ? 'Оплачен'
                          : 'Подтверждён',
                shippedOn: n === 35 ? '2026-07-01' : null,
              })
            }
          }
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onabort = () => reject(tx.error)
        }
      }),
  )
  await page.goto('./#/orders')
  await page.reload()
  await expect(page.locator('.deliveryPlan')).toContainText('Точек с GPS · 30')
  await page.getByText('Построить маршрут').click()
  await expect(page.locator('.visitBadge').first()).toHaveText('Визит 1')
  await expect(page.locator('.visitBadge').nth(1)).toHaveText('Визит 1')
  await expect(page.locator('.visitBadge').nth(30)).toHaveText('Визит 30')
  await expect(page.locator('.visitBadge').last()).toHaveText('Без GPS')
  const first = page.locator('.salesRow').filter({ hasText: 'Склад 1' })
  await expect(first.getByLabel('Маршрут', { exact: true })).toHaveAttribute('href', /45%2C42.01/)
  await expect(page.locator('.deliveryPlan')).toBeHidden()
  await expect(page.locator('.orderWeek .selected .dayCount')).toHaveText('35')
  await expect(page.locator('.orderWeek .weekDate').nth(4).locator('.dayCount')).toHaveText('1')
  await page.screenshot({ path: '.local/route.png' })
  await page.reload()
  await expect(page.locator('.visitBadge').nth(2)).toHaveText('Визит 2')
  await page.route('https://*.tile.openstreetmap.org/**', (r) =>
    r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }),
  )
  await page.getByLabel('Карта доставок').click()
  await expect(page.locator('.visitPin')).toHaveCount(30)
  await expect(page.locator('.visitPin.planned')).toHaveCount(30)
  await page
    .locator('.visitPin.planned')
    .first()
    .evaluate((el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true })))
  await expect(page.locator('.deliveryPopup a')).toHaveCount(2)
  await page.getByLabel('Закрыть карту').click()
  await expect(page.locator('.deliveryPlan')).toBeHidden()
  await page.getByLabel('Настроить маршрут').click()
  await page.getByText('Перестроить', { exact: true }).click()
  await expect(page.locator('.deliveryPlan')).toBeHidden()
  await page.getByLabel('Настроить маршрут').click()
  await page.getByLabel('Сбросить маршрут').click()
  await page.getByText('Выбрать первую точку вручную').click()
  await expect(page.getByLabel('Первая точка')).toBeVisible()
  await page.getByLabel('Первая точка').selectOption('45,42.3')
  await expect(page.locator('.orderRow').first()).toContainText('Точка 30')
  await expect(page.locator('.deliveryPlan')).toBeHidden()
  await page.setViewportSize({ width: 320, height: 740 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.getByRole('button', { name: 'В пути', exact: true }).click()
  page.once('dialog', (d) => d.accept('Закрыто до обеда'))
  await page.getByText('Пропустить точку').click()
  await expect(page.getByText(/Закрыто до обеда/)).toBeVisible()
  await expect(page.locator('.orderRow').first()).not.toContainText('Точка 30')
  await page.getByText('Свернуть рейс').click()
  await page.getByText(/Рейс · загрузка/).click()
  await page.getByLabel(/Хлеб · план/).click()
  await expect(page.getByLabel(/Хлеб · план/)).toBeChecked()
  await page.getByPlaceholder('Топливо, упаковка…').fill('Бензин')
  await page.getByPlaceholder('Сумма, ₽').fill('300')
  await page.getByText('Добавить расход').click()
  await expect(page.getByText(/Бензин ·/)).toBeVisible()
  page.once('dialog', (d) => d.accept())
  await page.getByText('Закрыть день').click()
  await expect(page.getByText('Обновить итоги дня')).toBeVisible()
  await page.getByLabel('Следующий день').click()
  await expect(page.locator('.deliveryPlan')).toContainText('Точек с GPS · 1')
  await expect(page.locator('.visitBadge')).toHaveCount(0)
})

import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { login } from './login'

test.use({ serviceWorkers: 'block' })

test('Фильтры применяются по кнопке, а населённые пункты выбираются множественно', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await login(page)
  await page.locator('nav a[href="#/clients"]').click()
  await expect(page.locator('.search input')).toHaveCSS('font-size', '16px')
  for (const [name, locality] of [
    ['Test', 'Locality'],
    ['Test 2', 'Locality 2'],
  ]) {
    await page.getByRole('link', { name: 'Новый клиент' }).first().click()
    for (const [field, value] of Object.entries({
      name,
      outlet: name === 'Test' ? 'Point 1' : 'Point 2',
      contact: 'Test',
      phone: name === 'Test' ? '00000001' : '00000002',
      locality,
      gps: name === 'Test' ? '55.75, 37.61' : '55.76, 37.62',
      street: 'Street',
      house: '1',
    }))
      await page.locator('[name=' + field + ']').fill(value)
    await page.getByText('Сохранить клиента').click()
  }
  await expect(page.locator('.clientCard')).toHaveCount(2)
  const clientSearch = page.locator('.search input')
  for (const query of ['Test 2', 'Point 2', 'Locality 2', '00000002']) {
    await clientSearch.fill(query)
    await expect(page.locator('.clientCard')).toHaveCount(1)
    await expect(page.locator('.clientCard')).toContainText('Test 2')
  }
  await clientSearch.fill('')
  await expect(page.locator('.clientCard')).toHaveCount(2)
  await page.getByRole('button', { name: 'Фильтры' }).click()
  const localityFilter = page.locator('.multiSelectFilter').first()
  await localityFilter.locator('summary').click()
  await localityFilter.getByLabel('Locality', { exact: true }).check()
  await localityFilter.getByLabel('Locality 2', { exact: true }).check()
  await page.getByLabel('Улица', { exact: true }).focus()
  await expect(localityFilter).not.toHaveAttribute('open', '')
  await page.getByLabel('Улица', { exact: true }).selectOption('Street')
  await page.getByLabel('Дом', { exact: true }).selectOption('1')
  await expect(page.locator('.clientCard')).toHaveCount(2)
  await page.getByRole('button', { name: 'Применить' }).click()
  await expect(page.locator('.clientCard')).toHaveCount(2)
  await expect(page.locator('.filters')).toHaveCount(0)

  await page.reload()
  await expect(page.locator('.clientCard')).toHaveCount(2)
  await page.getByRole('button', { name: 'Фильтры' }).click()
  const appliedLocalityFilter = page.locator('.multiSelectFilter').first()
  await appliedLocalityFilter.locator('summary').click()
  await expect(appliedLocalityFilter.getByLabel('Locality', { exact: true })).toBeChecked()
  await expect(appliedLocalityFilter.getByLabel('Locality 2', { exact: true })).toBeChecked()

  const kindFilter = page.locator('.multiSelectFilter').nth(1)
  await kindFilter.locator('summary').click()
  await expect(appliedLocalityFilter).not.toHaveAttribute('open', '')
  await kindFilter.locator('summary').click()
  await appliedLocalityFilter.locator('summary').click()
  await appliedLocalityFilter.getByLabel('Locality 2', { exact: true }).uncheck()
  await appliedLocalityFilter.locator('summary').click()
  await page.getByRole('button', { name: 'Применить' }).click()
  await expect(page.locator('.clientCard')).toHaveCount(1)

  await page.context().grantPermissions(['geolocation'])
  await page.context().setGeolocation({ latitude: 55.75, longitude: 37.61 })
  await page.context().route('https://*.tile.openstreetmap.org/**', (route) => route.abort())
  await page.context().route('https://tile.openstreetmap.de/**', (route) => route.abort())
  await page.context().route(/basemaps\.cartocdn\.com/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: readFileSync('public/icon-192.png'),
    }),
  )
  await page.getByRole('button', { name: 'Показать карту клиентов' }).click()
  await expect(page.locator('.clientMap')).toContainText('С GPS: 1 из 1')
  await expect(page.locator('.clientMap')).toHaveCSS('position', 'fixed')
  await expect(page.locator('.clientMap')).toHaveCSS('height', '844px')
  await expect(page.locator('.clientMapNotices')).toHaveCount(0)
  await expect(page.locator('.clientMap')).not.toContainText('Чтобы добавить точку на карту')
  await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(3)
})

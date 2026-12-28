import { test, expect } from '@playwright/test'

test('Фильтры применяются по кнопке, а населённые пункты выбираются множественно', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await page.getByRole('button', { name: 'Войти' }).click()
  await page.locator('nav a[href="#/clients"]').click()
  await expect(page.locator('.search input')).toHaveCSS('font-size', '16px')
  for (const [name, locality] of [
    ['Test', 'Locality'],
    ['Test 2', 'Locality 2'],
  ]) {
    await page.getByRole('link', { name: 'Новый клиент' }).first().click()
    for (const [field, value] of Object.entries({
      name,
      outlet: name,
      contact: 'Test',
      phone: '00000000',
      locality,
      street: 'Street',
      house: '1',
    }))
      await page.locator('[name=' + field + ']').fill(value)
    await page.getByText('Сохранить клиента').click()
  }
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
})

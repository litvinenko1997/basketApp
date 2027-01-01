import { test, expect } from '@playwright/test'
import { day } from '../../src/shared/lib/day'
import { login } from './login'
test('Планирование, остатки, фильтры адреса и ограничения сроков', async ({ page }, info) => {
  page.on('dialog', (d) => d.accept())
  await page.goto('./')
  await login(page)
  await page.getByRole('link', { name: 'Новый клиент' }).first().click()
  for (const [name, value] of Object.entries({
    name: 'Test',
    outlet: 'Test',
    contact: 'Test',
    phone: '00000000',
    locality: 'Locality',
    street: 'Street',
    house: '1',
  }))
    await page.locator('[name=' + name + ']').fill(value)
  await page.getByText('Сохранить клиента').click()
  await page.getByRole('button', { name: 'Фильтры' }).click()
  const localityFilter = page.locator('.multiSelectFilter').first()
  await localityFilter.locator('summary').click()
  await localityFilter.getByLabel('Locality', { exact: true }).check()
  await localityFilter.locator('summary').click()
  await page.getByLabel('Улица', { exact: true }).selectOption('Street')
  await page.getByLabel('Дом', { exact: true }).selectOption('1')
  await expect(page.locator('.clientCard')).toHaveCount(1)
  await page.getByRole('button', { name: 'Применить' }).click()
  await expect(page.locator('.filters')).toHaveCount(0)
  await page.locator('nav a[href="#/catalog"]').click()
  await page.getByText('Новый товар').click()
  for (const [name, value] of Object.entries({
    name: 'Test',
    sku: '1',
    stock: '12',
    price: '12.5',
    pack: '3',
  }))
    await page.locator('[name=' + name + ']').fill(value)
  await page.locator('select[name=category]').selectOption('__add_category__')
  await page.locator('input[name=category]').fill('Test')
  await page.getByLabel('Годен до').fill(day(1))
  await page.getByText('Сохранить товар').click()
  await page.locator('.productLink').waitFor()
  await page.getByLabel('Импорт и экспорт').click()
  for (const kind of ['CSV', 'JSON']) {
    const dl = page.waitForEvent('download')
    await page.getByText('Экспорт ' + kind).click()
    const file = await dl
    await file.saveAs(info.outputPath(file.suggestedFilename()))
    await page.locator('.menu input[type=file]').setInputFiles(info.outputPath(file.suggestedFilename()))
    await expect(page.getByRole('alert')).toHaveText('Каталог обновлён')
    await expect(page.locator('.productCard')).toHaveCount(1)
  }
  await page.getByLabel('Импорт и экспорт').click()
  await page.getByText('В заказ', { exact: true }).click()
  await page.getByLabel('Черновик · 1').click()
  await page.getByRole('button', { name: 'Клиент *' }).click()
  await page.locator('.searchablePickerOption').filter({ hasText: 'Test' }).click()
  await page.getByLabel('Дата заявки').fill(day(2))
  await page.getByText('Подтвердить заказ').click()
  await expect(page.getByRole('alert')).toContainText('срок годности')
  await page.getByLabel('Дата заявки').fill(day(1))
  await page.getByRole('button', { name: 'В черновики' }).click()
  await expect(page.locator('.tag')).toHaveText('Ожидает')
  await page.getByRole('button', { name: 'Подтвердить' }).click()
  await expect(page.locator('.tag')).toHaveText('Подтверждён')
  await page.locator('nav a[href="#/catalog"]').click()
  await expect(page.locator('.productCard')).toContainText('Остаток 9 шт.')
  await page.locator('nav a[href="#/orders"]').click()
  await expect(page.locator('.dateSelect input')).toHaveValue(day())
  await page.getByRole('button', { name: 'Завтра', exact: true }).click()
  await page.locator('a.orderRow').first().click()
  await page.getByLabel('Отменить заказ').click()
  await page.getByRole('dialog').locator('select').selectOption('Ошибка в заявке')
  await page.getByRole('button', { name: 'Отменить заявку' }).click()
  await expect(page.locator('.tag')).toHaveText('Отменён')
  await page.locator('nav a[href="#/catalog"]').click()
  await expect(page.locator('.productCard')).toContainText('Остаток 12 шт.')
})

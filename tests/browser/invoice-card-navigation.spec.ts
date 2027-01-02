import { expect, test } from '@playwright/test'
import { login } from './login'

test.use({ serviceWorkers: 'block' })

test('Карточка накладной, удаление и возврат к заказам клиента', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.clock.setFixedTime(new Date(2026, 6, 1, 11))
  await page.goto('./')
  await login(page)

  await page.locator('nav a[href="#/catalog"]').click()
  await page.getByRole('link', { name: 'Новый товар' }).click()
  await page.locator('[name=name]').fill('Хлеб')
  await page.locator('[name=sku]').fill('Х-01')
  await page.locator('[name=price]').fill('100')
  await page.locator('select[name=category]').selectOption('__add_category__')
  await page.locator('input[name=category]').fill('Выпечка')
  await page.locator('[name=stockMode]').selectOption('daily')
  await page.getByText('Сохранить товар').click()

  await page.locator('nav a[href="#/clients"]').click()
  await page.getByRole('link', { name: 'Новый клиент' }).click()
  for (const [field, value] of Object.entries({
    name: 'Тестовый клиент',
    outlet: 'Точка',
    contact: 'Ирина',
    phone: '00000000',
    locality: 'Калуга',
    street: 'Лесная',
    house: '1',
  }))
    await page.locator('[name=' + field + ']').fill(value)
  await page.getByText('Сохранить клиента').click()
  await page.locator('.clientCard .primary').click()
  await page.getByLabel('Добавить Хлеб').click()
  await page.getByText('Подтвердить заказ').click()
  await page.getByRole('button', { name: 'Отгрузить' }).click()
  await page.getByLabel('Без оплаты · в долг').check()
  await page.getByRole('button', { name: 'Подтвердить отгрузку' }).click()

  await expect(page.getByRole('button', { name: /Удалить накладную №/ })).toBeVisible()
  await page.locator('.orderSummaryCard h2 a').click()
  await page.getByRole('button', { name: 'Заказы' }).click()
  const invoice = page.locator('.clientInvoice').first()
  await expect(invoice).toBeVisible()
  await expect(invoice.locator('button[aria-label^="Удалить накладную"]')).toHaveCount(0)
  await invoice.locator('.clientInvoiceTitle').click()
  await expect(page.getByRole('button', { name: /Удалить накладную №/ })).toBeVisible()
  await page.getByRole('link', { name: 'Назад' }).click()
  await expect(page.getByRole('heading', { name: /Накладные/ })).toBeVisible()
  await expect(page.locator('.clientInvoice')).toHaveCount(1)
  await invoice.locator('.clientInvoiceTitle').click()
  const remove = page.getByRole('button', { name: /Удалить накладную №/ })
  page.once('dialog', (dialog) => dialog.dismiss())
  await remove.click()
  await expect(remove).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await remove.click()
  await expect(remove).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /Накладные/ })).toBeVisible()
  await expect(page.locator('.clientInvoice')).toHaveCount(0)
  await page.locator('nav a[href="#/orders"]').click()
  await page.getByLabel('Период заявок').selectOption('all')
  await expect(page.locator('a.orderRow')).toHaveCount(0)
})

import { test, expect } from '@playwright/test'
import { login } from './login'

test.use({ serviceWorkers: 'block' })

test('предлагает создать клиента, если поиск в новом заказе ничего не нашёл', async ({ page }) => {
  await page.goto('./')
  await login(page)
  await page.locator('nav a[href="#/orders"]').click()
  await page.getByRole('link', { name: 'Новый заказ' }).click()
  await page.getByRole('button', { name: 'Клиент *' }).click()
  await page.getByRole('searchbox', { name: 'Поиск клиента' }).fill('Новый магазин')

  await expect(page.getByText('Клиенты не найдены')).toBeVisible()
  const createClient = page.getByRole('link', { name: 'Создать клиента', exact: true })
  await expect(createClient).toBeVisible()
  await createClient.click()

  await expect(page).toHaveURL(/#\/clients\/new$/)
  await expect(page.getByLabel('Наименование клиента *')).toBeVisible()
})

import { test, expect, type Page } from '@playwright/test'
import { login } from './login'

test.use({ serviceWorkers: 'block' })

async function createClient(
  page: Page,
  values: { name: string; outlet: string; phone: string; house: string },
) {
  await page.getByRole('link', { name: 'Новый клиент' }).first().click()
  for (const [field, value] of Object.entries({
    name: values.name,
    outlet: values.outlet,
    contact: 'Контакт',
    phone: values.phone,
    locality: 'Калуга',
    street: 'Лесная',
    house: values.house,
  }))
    await page.locator('[name=' + field + ']').fill(value)
  await page.getByText('Сохранить клиента').click()
}

test('предупреждает о дубле и разрешает допустимые торговые точки', async ({ page }) => {
  await page.goto('./')
  await login(page)
  await page.locator('nav a[href="#/clients"]').click()
  await createClient(page, {
    name: 'ООО Маяк',
    outlet: 'Магазин',
    phone: '79990000000',
    house: '1',
  })
  await expect(page.getByRole('alert')).toHaveText('Клиент сохранён')

  await createClient(page, {
    name: 'ООО Маяк',
    outlet: 'Новая точка',
    phone: '79991111111',
    house: '1',
  })
  await expect(page.getByRole('alert')).toContainText('Клиент «ООО Маяк» уже есть')
  await page.locator('nav a[href="#/clients"]').click()
  await expect(page.locator('.clientCard')).toHaveCount(1)

  await createClient(page, {
    name: 'ООО Маяк',
    outlet: 'Магазин',
    phone: '79990000000',
    house: '2',
  })
  await expect(page.getByRole('alert')).toHaveText('Клиент сохранён')

  await createClient(page, {
    name: 'ИП Иванов',
    outlet: 'Другая точка',
    phone: '79992222222',
    house: '1',
  })
  await expect(page.getByRole('alert')).toHaveText('Клиент сохранён')
  await expect(page.locator('.clientCard')).toHaveCount(3)
})

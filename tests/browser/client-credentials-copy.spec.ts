import { expect, test } from '@playwright/test'
import { login } from './login'

test('копирует только логин и пароль из карточки клиента', async ({ page }) => {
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
  await page.goto('./')
  await login(page)
  await page.locator('nav a[href="#/clients"]').click()
  await page.getByRole('link', { name: 'Новый клиент' }).first().click()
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
  await page.getByLabel('Создать логин и пароль').click()
  await expect(page.getByLabel('Данные доступа клиента')).toBeVisible()

  const credentials = await page.locator('.clientCredentials dd').allTextContents()
  await page.getByLabel('Скопировать данные доступа').click()
  const copied = await page.evaluate(() => localStorage.getItem('copied-credentials'))

  expect(credentials).toHaveLength(3)
  expect(copied).toBe(credentials.slice(0, 2).join('\n'))
})

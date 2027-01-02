import { expect, test } from '@playwright/test'

for (const message of ['Неверный логин или пароль', 'Доступ клиента отозван']) {
  test(`показывает точную ошибку входа: ${message}`, async ({ page }) => {
    await page.route('**/api/login', (route) => route.fulfill({ status: 401, json: { error: message } }))
    await page.goto('./')
    await page.locator('[name=login]').fill('clientlogin123')
    await page.locator('[name=password]').fill('12345678')
    await page.getByRole('button', { name: 'Войти' }).click()

    await expect(page.getByRole('alert')).toContainText(message)
  })
}

test('показывает отзыв доступа после завершения клиентской сессии', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('basket.authNotice', 'Доступ клиента отозван')
  })
  await page.goto('./')

  await expect(page.getByRole('alert')).toContainText('Доступ клиента отозван')
})

test('Стандартная пара admin/admin не даёт доступ', async ({ page }) => {
  await page.goto('./')
  await page.locator('[name=login]').fill('admin')
  await page.locator('[name=password]').fill('admin')
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.getByRole('alert')).toContainText('Неверный формат логина')
  expect(await page.evaluate(() => localStorage.getItem('basket.session'))).toBeNull()
})

import { expect, type Page } from '@playwright/test'

export async function login(page: Page) {
  const username = page.locator('[name=login]')
  await username.fill(' litvinenko_n.v@mail.ru ')
  await expect(username).toHaveValue('litvinenko_n.v@mail.ru')
  const password = page.locator('[name=password]')
  await password.fill('local test 900')
  await expect(password).toHaveValue('localtest900')
  let current = 'localtest900'
  await page.route('**/api/admin', (route) => {
    const data = route.request().postDataJSON()
    if (data.action === 'logout') return route.fulfill({ json: { ok: true } })
    if (data.password !== current)
      return route.fulfill({ status: 401, json: { error: 'Неверный логин или пароль' } })
    if (data.action === 'change') current = data.next
    return route.fulfill({ json: { session: 'adm_test', backup: false } })
  })
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.locator('nav a[href="#/clients"]')).toBeVisible()
}

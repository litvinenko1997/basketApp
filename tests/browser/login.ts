import { expect, type Page } from '@playwright/test'

export async function login(page: Page) {
  const username = page.locator('[name=login]')
  await username.fill(' litvinenko_n.v@mail.ru ')
  await expect(username).toHaveValue('litvinenko_n.v@mail.ru')
  const password = page.locator('[name=password]')
  await password.fill('local test 900')
  await expect(password).toHaveValue('localtest900')
  const activation = page.locator('[name=activationToken]')
  if (await activation.count()) {
    await page.route(
      'https://api.github.com/repos/litvinenko1997/basketBaza/contents/portal-key.json*',
      (route) => route.fulfill({ json: { key: 'a'.repeat(64) } }),
      { times: 1 },
    )
    await activation.fill('test-only-token')
    await page.locator('[name=repeat]').fill('localtest900')
  }
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.locator('nav a[href="#/clients"]')).toBeVisible()
}

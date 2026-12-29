import type { Page } from '@playwright/test'

export async function login(page: Page) {
  await page.locator('[name=login]').fill('admin')
  await page.locator('[name=password]').fill('admin')
  await page.getByRole('button', { name: 'Войти' }).click()
}

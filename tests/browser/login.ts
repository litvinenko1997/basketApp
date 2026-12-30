import { expect, type Page } from '@playwright/test'

export async function login(page: Page) {
  const username = page.locator('[name=login]')
  await username.fill(' litvinenko_n.v@mail.ru ')
  await expect(username).toHaveValue('litvinenko_n.v@mail.ru')
  const password = page.locator('[name=password]')
  await password.fill('24 4383')
  await expect(password).toHaveValue('244383')
  await page.getByRole('button', { name: 'Войти' }).click()
}

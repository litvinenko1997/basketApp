import { test, expect } from '@playwright/test'
import { login } from './login'

test('чекбокс и время контакта выровнены в мобильной форме клиента', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await login(page)
  await page.locator('nav a[href="#/clients"]').click()
  await page.getByRole('link', { name: 'Новый клиент' }).first().click()

  const exchangeLabel = page.locator('.fields label.check').filter({ hasText: 'Обмен товара' })
  const checkboxAlignment = await exchangeLabel.evaluate((label) => {
    const input = label.querySelector('input')!
    const range = document.createRange()
    range.selectNodeContents(label)
    range.setEndBefore(input)
    const text = range.getBoundingClientRect()
    const checkbox = input.getBoundingClientRect()
    return Math.abs(text.top + text.height / 2 - (checkbox.top + checkbox.height / 2))
  })
  expect(checkboxAlignment).toBeLessThanOrEqual(2)

  const timeField = page.locator('.clientTimeControl')
  const timeDisplay = timeField.locator('.clientTimeDisplay')
  const timeAlignment = await timeField.evaluate((field) => {
    const control = field.getBoundingClientRect()
    const text = field.querySelector('.clientTimeDisplay')!.getBoundingClientRect()
    return Math.abs(text.top + text.height / 2 - (control.top + control.height / 2))
  })
  expect(timeAlignment).toBeLessThanOrEqual(1)
  await page.getByLabel('Время').fill('13:45')
  await expect(timeDisplay).toHaveText('13:45')
})

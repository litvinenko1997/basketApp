import { test, expect } from '@playwright/test'
test('Первый запуск и компактная вёрстка основных форм от 320 до 1280 пикселей', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 })
  await page.goto('./')
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.locator('.welcome')).toBeVisible()
  for (const width of [320, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 820 })
    expect(await page.locator('.welcome h2').evaluate((el) => el.clientHeight)).toBeLessThan(42)
    expect(await page.locator('.welcome h2').evaluate((el) => el.clientWidth)).toBeGreaterThan(168)
    expect(await page.locator('body').evaluate((el) => el.scrollWidth)).toBe(width)
  }
  await page.setViewportSize({ width: 320, height: 820 })
  await page.getByLabel('Период отчёта').selectOption('Период')
  await expect(page.locator('.range input[type=date]')).toHaveCount(2)
  expect(await page.locator('body').evaluate((el) => el.scrollWidth)).toBe(320)
  for (const [section, title] of [
    ['clients', 'Новый клиент'],
    ['catalog', 'Новый товар'],
    ['orders', 'Новый заказ'],
    ['returns', 'Новый возврат'],
  ]) {
    await page.locator('nav a[href="#/' + section + '"]').click()
    const create = page.getByRole('link', { name: title, exact: true })
    await expect(create).toBeVisible()
    expect(await page.locator('body').evaluate((el) => el.scrollWidth)).toBe(320)
    await create.click()
    await expect(page.locator('h1')).toHaveText(title)
    await expect(page.locator('form').first()).toBeVisible()
    expect(await page.locator('body').evaluate((el) => el.scrollWidth)).toBe(320)
  }
})

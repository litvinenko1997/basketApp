import { test, expect } from '@playwright/test'
import { login } from './login'

test('Артикул необязателен, категории выбираются и создаются при добавлении товара', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await login(page)
  await page.locator('nav a[href="#/catalog"]').click()

  for (const [index, category] of ['Напитки', 'Напитки'].entries()) {
    await page.getByRole('link', { name: 'Новый товар' }).click()
    const form = page.locator('form.editor')
    await expect(form.locator('[name=sku]')).not.toHaveJSProperty('required', true)
    await expect(form.locator('[name=barcode]')).not.toHaveJSProperty('required', true)
    await expect(form.locator('[name=manufacturer]')).not.toHaveJSProperty('required', true)
    await expect(form.locator('[name=category]')).toHaveJSProperty('required', true)
    await expect(form.locator('[name=price]')).toHaveJSProperty('required', true)
    await expect(form.locator('[name=unit]')).toHaveJSProperty('required', true)
    await expect(form.locator('[name=name]')).toHaveJSProperty('required', true)
    await expect(form.locator('[name=pack]')).not.toHaveJSProperty('required', true)
    await expect(form.locator('[name=stock]')).not.toHaveJSProperty('required', true)
    await expect(form.locator('[name=vat]')).not.toHaveJSProperty('required', true)
    await form.locator('[name=name]').fill('Без артикула ' + (index + 1))
    await form.locator('[name=price]').fill('100')
    await form.locator('[name=pack]').fill('')
    await form.locator('[name=stock]').fill('')
    await form.locator('[name=vat]').fill('')
    const categorySelect = form.locator('select[name=category]')
    if (index === 0) {
      await categorySelect.selectOption('__add_category__')
      await form.locator('input[name=category]').fill(category)
    } else {
      await categorySelect.selectOption(category)
    }
    await form.getByRole('button', { name: 'Сохранить товар' }).click()
    await expect(
      page.locator('.productCard').filter({ hasText: 'Без артикула ' + (index + 1) }),
    ).toBeVisible()
  }
  await expect(page.locator('.productCard')).toHaveCount(2)
  await page.getByLabel('Импорт и экспорт').click()
  const csvDownload = page.waitForEvent('download')
  await page.getByText('Экспорт CSV').click()
  const file = await csvDownload
  const filePath = info.outputPath(file.suggestedFilename())
  await file.saveAs(filePath)
  await page.once('dialog', (dialog) => dialog.accept())
  await page.locator('.menu input[type=file]').setInputFiles(filePath)
  await expect(page.getByRole('alert')).toHaveText('Каталог обновлён')
  await expect(page.locator('.productCard')).toHaveCount(2)
})

test('Карточка товара в каталоге компактно выглядит на телефоне', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await login(page)
  await page.locator('nav a[href="#/catalog"]').click()
  await page.getByRole('link', { name: 'Новый товар' }).click()

  const form = page.locator('form.editor')
  await form.locator('[name=name]').fill('Компактная карточка')
  await form.locator('[name=price]').fill('100')
  await form.locator('select[name=category]').selectOption('__add_category__')
  await form.locator('input[name=category]').fill('Тестовая')
  await form.getByRole('button', { name: 'Сохранить товар' }).click()

  const card = page.locator('.productCard')
  await expect(card).toBeVisible()
  const bounds = await card.boundingBox()
  expect(bounds?.height).toBeLessThan(180)
  await card.locator('.productCategory').click()
  await expect(page).toHaveURL(/#\/catalog$/)
  await card.locator('.productLink').click()
  await expect(page).toHaveURL(/#\/catalog\/.+/)
  await page.getByLabel('Назад', { exact: true }).click()
  await expect(card).toBeVisible()
})

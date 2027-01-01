import { test, expect } from '@playwright/test'
import { login } from './login'
import { readFileSync } from 'node:fs'
test('Импорт с переставленными колонками, смена статуса, фильтры, защита от дублей и восстановление', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 820 })
  await page.goto('./')
  await login(page)
  await page.locator('nav a[href="#/clients"]').click()
  const file = {
    name: 'contacts.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'Список за месяц;;;;;;;\r\nСектор;Адрес;Город;Телефон;Наша колонка;Магазин;Рейс;№ остановки\r\nОкруг;ул. Летняя, 10, корп. 4;с. Луч;"+7 000 111-22-33\n8 (000) 111-22-33\n+7 000 111-22-44";Звонить утром;Точка А;А03;2\r\nОкруг;ул. Луговая, 14;Парк;;;Точка А;А03;1\r\nОкруг;ул. Луговая, 14;Парк;;;Точка А;А03;1',
    ),
  }
  await page.getByRole('button', { name: 'Импорт из Excel' }).click()
  await page.locator('input[type=file]').setInputFiles(file)
  const commit = page.getByRole('button', { name: /Добавить клиентов/ })
  await expect(commit).toContainText('2')
  await expect(page.getByLabel('Поле Наша колонка')).toHaveValue('extra')
  await expect(page.getByLabel('Строка заголовков')).toHaveValue('1')
  expect(await page.locator('dialog').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(3)
  await commit.click()
  const cards = page.locator('.clientCard')
  await expect(cards).toHaveCount(2)
  const first = cards.filter({ hasText: 'Летняя' })
  await expect(first.locator('.stageSelect')).toHaveValue('Знакомство')
  await first.locator('.stageSelect').selectOption('Переговоры')
  await expect(first.locator('.stageSelect')).toHaveValue('Переговоры')
  const filter = page.getByLabel('Статус клиента', { exact: true })
  await filter.selectOption('Переговоры')
  await expect(cards).toHaveCount(1)
  await filter.selectOption('')
  await page.getByRole('button', { name: 'Фильтры' }).click()
  await page.getByLabel('Рейс', { exact: true }).selectOption('А03')
  await page.getByRole('button', { name: 'Применить', exact: true }).click()
  await expect(cards.first()).toContainText('Луговая')
  await page.getByRole('button', { name: 'Фильтры' }).click()
  await page.getByLabel('Телефон', { exact: true }).selectOption('Нет телефона')
  await page.getByRole('button', { name: 'Применить', exact: true }).click()
  await expect(cards).toHaveCount(1)
  await expect(cards.locator('a[href^="tel:"]')).toHaveCount(0)
  await cards.locator('a.stack').click()
  await page.getByLabel('Изменить клиента').click()
  await page.locator('[name=name]').fill('После знакомства')
  await page.locator('[name=house]').fill('15, офис 2')
  await page.locator('[name=phone]').fill('+70000000021')
  await page.locator('[name=contact]').fill('Тестовый контакт')
  await page.locator('[name=position]').selectOption('Закупщик')
  await page.locator('[name=inn]').fill('0000000000')
  await page.locator('input[accept="image/*"]').setInputFiles('public/icon-192.png')
  await expect(page.locator('img.photo')).toBeVisible()
  await page.getByText('Сохранить клиента').click()
  await expect(page.locator('h2').first()).toHaveText('После знакомства')
  await page.getByText('Контакты', { exact: true }).click()
  await expect(page.locator('.customerInfo')).toContainText('Закупщик')
  await expect(page.locator('.customerInfo')).toContainText('15, офис 2')
  await page.locator('nav a[href="#/clients"]').click()
  await page.getByRole('button', { name: 'Импорт из Excel' }).click()
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(commit).toBeDisabled()
  await expect(commit).toContainText('0')
  await page.keyboard.press('Escape')
  await page.locator('nav a[href="#/profile"]').click()
  await page.getByText('Копии', { exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByText('Экспорт JSON').click()
  const path = await (await download).path()
  const raw = JSON.parse(readFileSync(path, 'utf8'))
  expect(raw.clients).toHaveLength(2)
  const saved = raw.clients.find((r: { name: string }) => r.name === 'После знакомства')
  expect(saved).toMatchObject({
    phone: '+70000000021',
    inn: '0000000000',
    house: '15, офис 2',
    route: 'А03',
    stop: '1',
    contact: 'Тестовый контакт',
  })
  expect(saved.photo).toMatch(/^data:image\/jpeg;base64,/)
  const c = raw.clients.find((r: { stage: string }) => r.stage === 'Переговоры')
  expect(c.phones).toHaveLength(1)
  expect(c.localityType).toBe('Село')
  expect(c.house).toBe('10, корп. 4')
  expect(c.source.cells).toContainEqual(['Наша колонка', 'Звонить утром', ''])
  expect(c.stage).toBe('Переговоры')
  await page.locator('input[type=file]').setInputFiles(path)
  await page.getByText('Заменить данные').click()
  await expect(page.locator('h1')).toHaveText('Дашборд')
  await page.locator('nav a[href="#/clients"]').click()
  await expect(first.locator('.stageSelect')).toHaveValue('Переговоры')
  await expect(
    cards.filter({ hasText: 'После знакомства' }).locator('a[href="tel:+70000000021"]'),
  ).toHaveCount(1)
  await first.locator('a.stack').click()
  await page.getByText('Контакты', { exact: true }).click()
  await page.locator('.sourceDetails summary').click()
  await expect(page.locator('.sourceDetails')).toContainText('Звонить утром')
  await page.locator('.stageSelect').selectOption('Пауза')
  await expect(page.locator('.stageSelect')).toHaveValue('Пауза')
})

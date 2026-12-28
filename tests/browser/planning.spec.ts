import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
test('Завтра, сводка двух клиентов, минимум, правка, предоплата, досрочная отгрузка и доход', async ({
  page,
  context,
}, info) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.clock.setFixedTime(new Date(2026, 6, 9, 12))
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 55.5, longitude: 37.5 })
  await context.route('https://www.google.com/**', (r) => r.fulfill({ body: 'map' }))
  await page.goto('./')
  await page.getByRole('button', { name: 'Войти' }).click()
  await page.locator('nav a[href="#/profile"]').click()
  await page.getByRole('button', { name: 'Продажи', exact: true }).click()
  await page.locator('#sales [name=minimumOrder]').fill('200')
  await page.locator('#sales [name=commission]').fill('7.5')
  await page.locator('[name=monthlyGoal]').fill('1000')
  await page.locator('[name=inactivityDays]').fill('7')
  await page.getByText('Сохранить условия').click()
  await expect(page.getByRole('alert')).toContainText('Условия продаж сохранены')
  await page.locator('nav a[href="#/catalog"]').click()
  await page.getByRole('link', { name: 'Новый товар' }).click()
  for (const [name, value] of Object.entries({
    name: 'Хлеб пшеничный',
    sku: 'Х-01',
    category: 'Хлеб',
    stock: '12',
    price: '100',
    pack: '1',
  }))
    await page.locator('[name=' + name + ']').fill(value)
  await page.locator('input[type=file]').setInputFiles('public/icon-192.png')
  await expect(page.locator('img.photo')).toBeVisible()
  await page.getByText('Сохранить товар').click()
  await page.locator('.productLink').click()
  await expect(page.locator('[name=price]')).toHaveCount(0)
  await page.getByRole('button', { name: /Увеличить фото/ }).click()
  await page.getByLabel('Масштаб').click()
  await expect(page.locator('.photoStage.magnified')).toBeVisible()
  await page.getByLabel('Закрыть фото').click()
  let orderURL = '',
    editURL = ''
  for (const shop of ['Лавка', 'Кафе']) {
    await page.locator('nav a[href="#/clients"]').click()
    await page.getByRole('link', { name: 'Новый клиент' }).click()
    for (const [k, v] of Object.entries({
      name: shop,
      outlet: shop,
      contact: 'Анна',
      phone: '00000000',
      locality: 'Калуга',
      street: 'Лесная',
      house: '1',
    }))
      await page.locator('[name=' + k + ']').fill(v)
    await page.locator('[name=term]').selectOption('Предоплата')
    if (shop === 'Кафе') await page.locator('[name=minimumOrder]').fill('100')
    await page.getByText('Сохранить клиента').click()
    const card = page.locator('.clientCard').filter({ hasText: shop })
    if (shop === 'Лавка') {
      const popup = page.waitForEvent('popup')
      await card.getByLabel('Маршрут').click()
      const map = await popup
      await map.waitForURL(/google.com\/maps/)
      const params = new URL(map.url()).searchParams
      expect(params.has('origin')).toBe(false)
      expect(params.get('dir_action')).toBe('navigate')
      expect(params.get('travelmode')).toBe('driving')
      expect(params.get('destination')).toContain('Лесная')
      await map.close()
    }
    await card.locator('.primary').click()
    await expect(page.getByLabel('Дата заявки')).toHaveValue('2026-07-10')
    await expect(page.locator('[name=term]')).toHaveValue('Предоплата')
    await page.locator('.picker .peek').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('button', { name: 'Вернуться' }).click()
    await page.locator('.picker .icon').click()
    const submit = page.getByText('Подтвердить заказ')
    if (shop === 'Лавка') {
      await expect(submit).toBeDisabled()
      await expect(page.locator('.minNote')).toContainText('Ещё 100 ₽')
      await page.getByLabel('Увеличить', { exact: true }).click()
    }
    await submit.click()
    await expect(page.getByText('Отгрузить')).toBeVisible()
    await expect(page.getByText('Оформить возврат')).toHaveCount(0)
    if (shop === 'Лавка') {
      orderURL = page.url()
      await page.getByLabel('Изменить заявку').click()
      await expect(page.getByText('Сохранить изменения')).toBeVisible()
      editURL = page.url()
      await page.getByLabel('Количество Хлеб').fill('13')
      await page.getByText('Сохранить изменения').click()
      await expect(page.getByRole('alert')).toContainText('остаток')
      await page.getByLabel('Количество Хлеб').fill('3')
      await page.getByText('Сохранить изменения').click()
      await expect(page.getByText('К оплате 300 ₽')).toBeVisible()
      await page.getByRole('button', { name: 'Предоплата', exact: true }).click()
      await page.getByRole('button', { name: 'Сохранить оплату' }).click()
      await expect(page.locator('.tag').first()).toHaveText('Оплачен')
      await expect(page.getByText('Отгрузить')).toBeVisible()
    }
  }
  await page.locator('nav a[href="#/catalog"]').click()
  await expect(page.locator('.productCard')).toContainText('Остаток 8 шт.')
  await page.locator('nav a[href="#/dashboard"]').click()
  await expect(page.locator('.forecast strong')).toHaveText(['0 ₽', '400 ₽', '400 ₽'])
  await page.locator('nav a[href="#/orders"]').click()
  await page.getByText('Завтра', { exact: true }).click()
  await expect(page.locator('a.orderRow')).toHaveCount(2)
  await page.getByText('Количество по товарам').click()
  await expect(page.locator('.production details')).toContainText('4 шт.')
  const csv = page.waitForEvent('download')
  await page.getByText('План в CSV').click()
  expect(readFileSync(await (await csv).path(), 'utf8')).toContain('Х-01;Хлеб пшеничный;4;шт.;2')
  await page.getByText('План в PDF').click()
  const pdf = page.waitForEvent('download')
  await page.getByText('Скачать PDF').click()
  await (await pdf).saveAs(info.outputPath('day.pdf'))
  expect(readFileSync(info.outputPath('day.pdf')).subarray(0, 5).toString()).toBe('%PDF-')
  await page.keyboard.press('Escape')
  await page.goto(orderURL)
  await page.getByText('Отгрузить').click()
  await page.getByRole('button', { name: 'Подтвердить отгрузку' }).click()
  await expect(page.locator('.orderTimeline')).toContainText('Отгружено09.07.2026')
  await expect(page.locator('.orderTimeline')).toContainText('Последняя оплата09.07.2026')
  await expect(page.getByText('Оформить возврат')).toBeVisible()
  await page.locator('nav a[href="#/dashboard"]').click()
  await expect(page.locator('.forecast strong')).toHaveText(['22,50 ₽', '100 ₽', '400 ₽'])
  await expect(page.locator('.metric strong').first()).toHaveText('300 ₽')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '30')
  await expect(page.locator('.goal')).toContainText('Прогноз до конца месяца · 400 ₽')
  await page.locator('nav a[href="#/orders"]').click()
  await expect(page.locator('a.orderRow')).toHaveCount(0)
  await page.getByText('Выполнены', { exact: false }).first().click()
  await expect(page.locator('a.orderRow')).toHaveCount(1)
  await page.getByText('В работе', { exact: false }).first().click()
  await page.getByText('Завтра', { exact: true }).click()
  await expect(page.locator('a.orderRow')).toHaveCount(1)
  await expect(page.getByLabel('Только к отгрузке')).toHaveCount(0)
  await page.getByText('Количество по товарам').click()
  await expect(page.locator('.production details')).toContainText('1 шт.')
  await page.clock.setFixedTime(new Date(2026, 6, 10, 12))
  await page.reload()
  await page.goto(editURL)
  await expect(page.getByText('Заявку можно изменить только в день создания')).toBeVisible()
  await page.goto(orderURL)
  await expect(page.getByLabel('Повторить заказ')).toBeVisible()
  await expect(page.getByLabel('Изменить заявку')).toHaveCount(0)
  await page.getByLabel('Повторить заказ').click()
  await expect(page.getByLabel('Дата заявки')).toHaveValue('2026-07-11')
  await expect(page.getByLabel('Количество Хлеб')).toHaveValue('3')
  await expect(page.getByText('Покупали')).toBeVisible()
  await page.clock.setFixedTime(new Date(2026, 6, 17, 12))
  await page.reload()
  await page.locator('nav a[href="#/dashboard"]').click()
  await page.locator('.signal').filter({ hasText: 'Без заказов' }).click()
  await expect(page.locator('.controlList')).toContainText('Лавка')
  await page.locator('.signal').filter({ hasText: 'Не отгружено' }).click()
  await expect(page.locator('.controlList')).toContainText('Кафе')
})

import { test, expect } from '@playwright/test'

test.use({ serviceWorkers: 'block' })

test('Предложения клиента учитывают каталог и позволяют скрывать и возвращать товары', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await page.getByRole('button', { name: 'Войти' }).click()

  await page.locator('nav a[href="#/profile"]').click()
  await page.getByRole('button', { name: 'Продажи', exact: true }).click()
  await page.locator('[name=productInactivityDays]').fill('14')
  await page.getByText('Сохранить условия').click()
  await expect(page.getByRole('alert')).toContainText('Условия продаж сохранены')

  await page.locator('nav a[href="#/catalog"]').click()
  await page.getByRole('link', { name: 'Новый товар' }).click()
  await page.locator('[name=name]').fill('Новый напиток')
  await page.locator('[name=sku]').fill('DR-01')
  await page.locator('[name=price]').fill('100')
  await page.locator('[name=stock]').fill('10')
  await page.locator('[name=pack]').fill('1')
  await page.locator('select[name=category]').selectOption('__add_category__')
  await page.locator('input[name=category]').fill('Напитки')
  await page.getByText('Сохранить товар').click()

  await page.locator('nav a[href="#/clients"]').click()
  await page.getByRole('link', { name: 'Новый клиент' }).click()
  for (const [field, value] of Object.entries({
    name: 'Тестовый клиент',
    outlet: 'Точка',
    contact: 'Ирина',
    phone: '00000000',
    locality: 'Калуга',
    street: 'Лесная',
    house: '1',
  }))
    await page.locator('[name=' + field + ']').fill(value)
  await page.getByText('Сохранить клиента').click()
  await page.locator('.clientCard a[href^="#/clients/"]').click()
  await page.getByRole('button', { name: 'Аналитика' }).click()

  const header = page.locator('.clientHeader')
  const financeDashboard = page.locator('.clientFinanceDashboard')
  const periodToggle = financeDashboard.getByLabel('Фильтр периода')
  const periodControl = financeDashboard.getByLabel('Период отчёта')
  const analysisTabs = page.locator('.clientSales > .sectionSwitch button')
  await expect(financeDashboard.getByRole('heading', { name: 'Финансы и динамика' })).toBeVisible()
  await page.setViewportSize({ width: 320, height: 844 })
  await expect(periodToggle).toBeVisible()
  const periodBox = await periodToggle.boundingBox()
  const financeTitleBox = await financeDashboard.locator('.clientFinanceHeader h2').boundingBox()
  expect(periodBox && financeTitleBox).toBeTruthy()
  expect(
    Math.abs(
      periodBox!.y +
        periodBox!.height / 2 -
        (financeTitleBox!.y + financeTitleBox!.height / 2),
    ),
  ).toBeLessThanOrEqual(2)
  await periodToggle.click()
  await expect(periodControl).toBeVisible()
  const periodPopoverBox = await financeDashboard.locator('.clientPeriodPopover').boundingBox()
  expect(periodPopoverBox).toBeTruthy()
  expect(periodPopoverBox!.x).toBeGreaterThanOrEqual(0)
  expect(periodPopoverBox!.x + periodPopoverBox!.width).toBeLessThanOrEqual(320)
  await periodControl.selectOption('7 дней')
  await periodToggle.click()
  await expect(periodControl).toHaveValue('7 дней')
  await periodToggle.click()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(analysisTabs).toHaveCount(3)
  const tabRows = await analysisTabs.evaluateAll((elements) =>
    elements.map((element) => Math.round(element.getBoundingClientRect().y)),
  )
  expect(new Set(tabRows).size).toBe(1)
  await expect(financeDashboard.locator('.trendPanel')).toBeVisible()
  await expect(financeDashboard).toContainText('Финансы и динамика')
  await expect(financeDashboard).toContainText('% от отгрузок')
  await expect(page.getByText(/Фактические отгрузки после скидок/)).toHaveCount(0)
  await expect(header).toHaveCSS('flex-wrap', 'nowrap')
  await expect(header.locator('.clientActions')).toHaveCSS('flex-wrap', 'nowrap')
  const headerBox = await header.boundingBox(),
    titleBox = await header.locator('h2').boundingBox(),
    actionsBox = await header.locator('.clientActions').boundingBox()
  expect(headerBox && titleBox && actionsBox).toBeTruthy()
  expect(actionsBox!.x).toBeGreaterThanOrEqual(titleBox!.x + titleBox!.width)
  expect(actionsBox!.x + actionsBox!.width).toBeLessThanOrEqual(headerBox!.x + headerBox!.width)
  await page
    .locator('.clientSales .sectionSwitch')
    .getByRole('button', { name: 'Возвраты', exact: true })
    .click()
  await expect(page.getByRole('heading', { name: /Возвращённые позиции/ })).toBeVisible()
  await expect(page.getByText('Новый напиток')).toHaveCount(0)
  await page.getByRole('button', { name: 'Что предложить' }).click()

  await expect(page.locator('.clientSales .resultScroll table')).toBeVisible()
  const row = page.locator('.resultScroll tbody tr').filter({ hasText: 'Новый напиток' })
  await expect(row).toBeVisible()
  const reasonFilter = page.locator('.clientSales .resultTools select')
  await expect(reasonFilter).toHaveAttribute('aria-label', 'Причина рекомендации')
  await reasonFilter.selectOption('Не заказывали')
  await expect(reasonFilter).toHaveValue('Не заказывали')
  await expect(row).toBeVisible()
  const search = page.locator('.clientSales .resultTools input')
  await search.fill('несуществующий товар')
  await expect(row).toHaveCount(0)
  await search.fill('')
  await expect(row).toBeVisible()
  await row.getByLabel('Не предлагать товар').click()
  await expect(row).toHaveCount(0)

  await page.getByRole('button', { name: 'Показать скрытые товары' }).click()
  const hiddenRow = page.locator('.resultScroll tbody tr').filter({ hasText: 'Новый напиток' })
  await expect(hiddenRow).toBeVisible()
  await hiddenRow.getByLabel('Вернуть товар в предложения').click()
  await expect(hiddenRow).toHaveCount(0)
  await page.getByRole('button', { name: 'Вернуться к предложениям' }).click()
  await expect(page.locator('.resultScroll tbody tr').filter({ hasText: 'Новый напиток' })).toBeVisible()
})

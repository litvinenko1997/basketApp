import { test, expect } from '@playwright/test'

test.use({ serviceWorkers: 'block' })

test('поиск не сжимается, выбранная дата сохраняется в новом заказе', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.clock.setFixedTime(new Date(2026, 6, 7, 10))
  await page.goto('./')
  await page.getByRole('button', { name: 'Войти' }).click()
  await page.locator('nav a[href="#/orders"]').click()

  const dateNavigator = page.locator('.calendarPanel .dateSelect')
  const dateNavigatorBox = await dateNavigator.boundingBox()
  expect(dateNavigatorBox).toBeTruthy()
  expect(dateNavigatorBox!.width).toBeLessThanOrEqual(232)
  const calendarBox = await page.locator('.calendarPanel').boundingBox()
  expect(calendarBox).toBeTruthy()
  expect(
    Math.abs(
      dateNavigatorBox!.x +
        dateNavigatorBox!.width / 2 -
        (calendarBox!.x + calendarBox!.width / 2),
    ),
  ).toBeLessThanOrEqual(1)
  const displayedDate = dateNavigator.locator('.dateValue > span')
  await expect(displayedDate).toHaveText('07.07.2026')
  const displayedDateBox = await displayedDate.boundingBox()
  const dateFieldBox = await dateNavigator.locator('.dateValue').boundingBox()
  expect(displayedDateBox && dateFieldBox).toBeTruthy()
  expect(
    Math.abs(
      displayedDateBox!.x +
        displayedDateBox!.width / 2 -
        (dateFieldBox!.x + dateFieldBox!.width / 2),
    ),
  ).toBeLessThanOrEqual(1)
  const [previousBox, dateBox, nextBox] = await dateNavigator.locator(':scope > *').evaluateAll(
    (elements) => elements.map((element) => element.getBoundingClientRect().toJSON()),
  )
  expect(dateBox.x).toBeGreaterThan(previousBox.x + previousBox.width)
  expect(nextBox.x).toBeGreaterThan(dateBox.x + dateBox.width)
  await expect(page.locator('.calendarPanel')).toHaveCSS('border-top-width', '1px')

  const toolbar = page.locator('.ordersPage > .toolbar')
  const statusFilter = toolbar.getByLabel('Все статусы')
  const datePreset = toolbar.getByLabel('Период заявок')
  const orderTab = toolbar.getByLabel('Раздел заявок')
  await expect(statusFilter).toBeVisible()
  await expect(datePreset).toBeVisible()
  await expect(orderTab).toBeVisible()
  await expect(toolbar.locator('select')).toHaveCount(3)
  await expect(page.locator('.datePresetButtons')).not.toBeVisible()
  await expect(page.locator('.orderTabs')).not.toBeVisible()
  const actionsBox = await toolbar.locator('.ordersToolbarActions').boundingBox()
  const buttonsBox = await toolbar.locator('.ordersToolbarButtons').boundingBox()
  const statusFilterBox = await toolbar.locator('.ordersStatusFilter').boundingBox()
  const datePresetBox = await datePreset.boundingBox()
  const orderTabBox = await orderTab.boundingBox()
  expect(actionsBox && buttonsBox && statusFilterBox && datePresetBox && orderTabBox).toBeTruthy()
  expect(Math.abs(statusFilterBox!.y - actionsBox!.y)).toBeLessThan(5)
  expect(Math.abs(orderTabBox!.y - datePresetBox!.y)).toBeLessThan(5)
  expect(datePresetBox!.width).toBeGreaterThanOrEqual(140)
  expect(orderTabBox!.width).toBeGreaterThanOrEqual(140)

  await statusFilter.selectOption('Черновик')
  await expect(toolbar.locator('.ordersStatusFilter')).toHaveClass(/active/)
  await datePreset.selectOption('tomorrow')
  await expect(page.getByLabel('Дата заявки')).toHaveValue('2026-07-08')
  await orderTab.selectOption('Выполнены')
  await expect(orderTab).toHaveValue('Выполнены')

  const search = toolbar.locator('.search')
  const toolbarBox = await toolbar.boundingBox()
  const searchBox = await search.boundingBox()
  expect(toolbarBox && searchBox && buttonsBox).toBeTruthy()
  expect(searchBox!.width).toBeGreaterThan(toolbarBox!.width * 0.6)
  expect(Math.abs(searchBox!.y - buttonsBox!.y)).toBeLessThan(5)
  expect(searchBox!.x + searchBox!.width).toBeLessThanOrEqual(buttonsBox!.x)

  await page.getByLabel('Дата заявки').fill('2026-07-10')
  await expect(datePreset).toHaveValue('custom')
  await page.getByRole('link', { name: 'Новый заказ' }).click()
  await expect(page.getByLabel('Дата заявки')).toHaveValue('2026-07-10')
})

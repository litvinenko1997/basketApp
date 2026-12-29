import { test, expect } from '@playwright/test'
import { login } from './login'

test('Возвраты автоматически связываются с поставкой или отдельной задачей', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.clock.setFixedTime(new Date(2026, 6, 1, 11))
  await page.goto('./')
  await login(page)
  await page.locator('nav a[href="#/catalog"]').click()
  for (const [index, product] of [
    { name: 'Хлеб', sku: 'Х-01' },
    { name: 'Молоко', sku: 'М-01' },
  ].entries()) {
    await page.getByRole('link', { name: 'Новый товар' }).click()
    await page.locator('[name=name]').fill(product.name)
    await page.locator('[name=sku]').fill(product.sku)
    await page.locator('[name=price]').fill('100')
    if (index === 0) {
      await page.locator('select[name=category]').selectOption('__add_category__')
      await page.locator('input[name=category]').fill('Выпечка')
    } else await page.locator('select[name=category]').selectOption('Выпечка')
    await page.locator('[name=stockMode]').selectOption('daily')
    await page.getByText('Сохранить товар').click()
  }
  await page.locator('nav a[href="#/clients"]').click()
  await page.getByRole('link', { name: 'Новый клиент' }).click()
  for (const [key, value] of Object.entries({
    name: 'Пекарня',
    outlet: 'Точка',
    contact: 'Ирина',
    phone: '00000000',
    locality: 'Калуга',
    street: 'Лесная',
    house: '1',
  }))
    await page.locator('[name=' + key + ']').fill(value)
  await page.getByText('Сохранить клиента').click()
  await page.locator('.clientCard .primary').click()
  await expect(page.locator('[name=term]')).toHaveValue('При получении')
  await page.getByLabel('Добавить Хлеб').click()
  await page.getByLabel('Добавить Молоко').click()
  await page.getByLabel('Добавить Молоко').click()
  await page.getByText('Подтвердить заказ').click()
  await expect(page.getByRole('button', { name: 'Отгрузить' })).toBeVisible()
  const detailActions = page.locator('.orderDetailActions')
  await expect(detailActions).toHaveCSS('flex-wrap', 'nowrap')
  const actionRows = await detailActions
    .locator(':scope > *')
    .evaluateAll((elements) => elements.map((element) => Math.round(element.getBoundingClientRect().y)))
  expect(new Set(actionRows).size).toBe(1)
  await expect(detailActions).toHaveText('')
  await page.getByRole('button', { name: 'Отгрузить' }).click()
  await page.getByLabel('Оплатил сразу').check()
  await page.getByRole('button', { name: 'Подтвердить отгрузку' }).click()
  const shippedOrderUrl = page.url()
  await page.locator('nav a[href="#/returns"]').click()
  await page.getByRole('link', { name: 'Новый возврат' }).click()
  await page.getByRole('button', { name: 'Клиент *' }).click()
  await page.getByLabel('Поиск клиента').fill('Пекарня')
  await expect(page.locator('.searchablePickerOption')).toHaveCount(1)
  await page.locator('.searchablePickerOption').click()
  await page.getByRole('button', { name: 'Накладная *' }).click()
  await page.getByLabel('Поиск накладной').fill('№')
  await expect(page.locator('.searchablePickerOption')).toHaveCount(1)
  await page.locator('.searchablePickerOption').click()
  await expect(page.getByRole('button', { name: 'Накладная *' })).toContainText('№')
  await page.goto(shippedOrderUrl)

  await page.getByRole('link', { name: 'Оформить возврат' }).click()
  await page.getByLabel('Вернуть Хлеб').fill('1')
  await page.locator('select[name=reason]').selectOption('Брак')
  await page.getByRole('button', { name: 'Оформить возврат' }).click()
  await page.locator('nav a[href="#/returns"]').click()
  await expect(page.locator('.returnEntry').first()).toContainText('Ожидает накладную')
  await expect(page.locator('.returnEntry')).not.toContainText('Хлеб')
  await page.locator('.returnEntry').first().click()
  await page.getByRole('link', { name: /Исходный заказ №/ }).click()
  await page.getByLabel('Повторить заказ').click()
  await expect(page.locator('.orderForm .panel .notice')).toContainText('Возврат $ · 1 шт.')
  await page.getByText('Подтвердить заказ').click()
  await expect(page.getByText('Возвраты, учтённые в накладной')).toBeVisible()
  await page.locator('nav a[href="#/orders"]').click()
  await page.getByLabel('Дата заявки').fill('2026-07-02')
  await expect(page.locator('.orderReturnMarker')).toContainText('Возврат')
  await expect(page.locator('.orderReturnIcon')).toHaveAttribute('aria-label', 'Возврат $ · 1 шт.')

  await page.locator('nav a[href="#/returns"]').click()
  await page.locator('.returnEntry').first().click()
  const returnActions = page.locator('.returnDetailActions')
  await expect(returnActions).toHaveCSS('flex-wrap', 'nowrap')
  const returnActionRows = await returnActions
    .locator('button')
    .evaluateAll((elements) => elements.map((element) => Math.round(element.getBoundingClientRect().y)))
  expect(new Set(returnActionRows).size).toBe(1)
  await page.getByLabel('Изменить').click()
  await page.getByLabel('Как доставить возвращённый товар?').selectOption('delivered')
  await page.getByRole('button', { name: 'Накладная для зачёта' }).click()
  await page.getByLabel('Поиск накладной для зачёта').fill('№')
  await expect(page.locator('.searchablePickerOption')).toHaveCount(1)
  await page.locator('.searchablePickerOption').click()
  await page.getByRole('button', { name: 'Накладная для зачёта' }).click()
  await page.locator('.searchablePickerOption').first().click()
  await page.getByRole('button', { name: 'Сохранить изменения' }).click()
  await expect(page.getByRole('link', { name: /Зачтено по накладной/ })).toBeVisible()
  await page.locator('nav a[href="#/returns"]').click()
  await expect(page.locator('.returnEntry').first()).toContainText('Накладная №')

  await page.locator('nav a[href="#/orders"]').click()
  await page.getByLabel('Дата заявки').fill('2026-07-02')
  await page.locator('.orderReturnMarker').click()
  await page.getByRole('link', { name: 'Добавить возврат к этой поставке' }).click()
  await page.getByRole('button', { name: 'Накладная *' }).click()
  await page.locator('.searchablePickerOption').nth(1).click()
  await page.getByLabel('Вернуть Молоко').fill('1')
  await page.locator('select[name=reason]').selectOption('Брак')
  await page.getByRole('button', { name: 'Оформить возврат' }).click()
  await expect(page.getByRole('link', { name: /Зачтено по накладной/ })).toBeVisible()
  await page.getByRole('link', { name: /Зачтено по накладной/ }).click()
  await expect(page.getByText('Зачёт возвратов по актам')).toBeVisible()
  await expect(page.getByRole('heading', { name: '100 ₽' })).toBeVisible()

  await page.locator('nav a[href="#/returns"]').click()
  await page.locator('.returnEntry').first().click()
  await page.getByRole('link', { name: /Исходный заказ №/ }).click()
  await page.getByRole('link', { name: 'Оформить возврат' }).click()
  await page.getByLabel('Вернуть Молоко').fill('1')
  await page.getByLabel('Как доставить возвращённый товар?').selectOption('standalone')
  await page.getByLabel('Дата отдельной доставки').fill('2026-07-02')
  await page.locator('select[name=reason]').selectOption('Брак')
  await page.getByRole('button', { name: 'Оформить возврат' }).click()
  await page.locator('nav a[href="#/returns"]').click()
  await expect(page.locator('.returnEntry')).toHaveCount(3)
  await expect(
    page
      .locator('.returnEntry')
      .filter({ hasText: /Накладная №/ })
      .first(),
  ).toBeVisible()
  await page.locator('nav a[href="#/orders"]').click()
  await page.getByLabel('Дата заявки').fill('2026-07-02')
  await expect(page.getByText('Возвраты без товарного заказа · 1')).toBeVisible()
  await page.getByLabel('Отметить возврат доставленным').click()
  await expect(page.getByText('Возвраты без товарного заказа · 1')).toHaveCount(0)

  await page.locator('nav a[href="#/clients"]').click()
  await page.locator('.clientCard a[href^="#/clients/"]').click()
  await page.getByRole('button', { name: 'Визиты' }).click()
  await expect(page.getByRole('heading', { name: 'Работа с клиентом' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Заказы' }).click()
  await expect(page.getByRole('heading', { name: /Накладные/ })).toBeVisible()
  await expect(page.locator('.clientInvoice')).toHaveCount(1)
  await expect(page.getByText('История оплат')).toHaveCount(0)
  await expect(page.getByText(/Состав заказа/)).toHaveCount(0)
  await page.setViewportSize({ width: 320, height: 844 })
  const invoice = page.locator('.clientInvoice').first()
  const invoiceBox = await invoice.boundingBox()
  const invoiceMetaBox = await invoice.locator('.clientInvoiceMeta').boundingBox()
  const invoiceTitleBox = await invoice.locator('.clientInvoiceTitle').boundingBox()
  const invoiceDateBox = await invoice.locator('.clientInvoiceFooter > small').boundingBox()
  const invoiceAmountBox = await invoice.locator('.clientInvoiceFooterMeta > strong').boundingBox()
  expect(
    invoiceBox && invoiceMetaBox && invoiceTitleBox && invoiceDateBox && invoiceAmountBox,
  ).toBeTruthy()
  expect(invoiceMetaBox!.x + invoiceMetaBox!.width).toBeLessThanOrEqual(
    invoiceBox!.x + invoiceBox!.width + 1,
  )
  expect(
    Math.abs(
      invoiceTitleBox!.y +
        invoiceTitleBox!.height / 2 -
        (invoiceMetaBox!.y + invoiceMetaBox!.height / 2),
    ),
  ).toBeLessThanOrEqual(1)
  expect(
    Math.abs(
      invoiceDateBox!.y +
        invoiceDateBox!.height / 2 -
        (invoiceAmountBox!.y + invoiceAmountBox!.height / 2),
    ),
  ).toBeLessThanOrEqual(1)
  await expect(page.locator('.clientInvoice .tag').first()).toHaveText('Оплачена')
  await expect(page.getByRole('button', { name: 'Открыть PDF' }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Скачать PDF' }).first()).toBeVisible()

  await page.getByRole('button', { name: 'Аналитика' }).click()
  await page
    .locator('.clientSales .sectionSwitch')
    .getByRole('button', { name: 'Возвраты', exact: true })
    .click()
  const returnedProducts = page.locator('.resultsPanel tbody tr')
  await expect(returnedProducts).toHaveCount(2)
  await expect(returnedProducts.filter({ hasText: 'Молоко' })).toHaveCount(1)
  await expect(returnedProducts.filter({ hasText: 'Хлеб' })).toHaveCount(1)
})

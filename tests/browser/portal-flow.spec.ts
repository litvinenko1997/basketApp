import { test, expect, type Page } from '@playwright/test'
import { DatabaseSync } from 'node:sqlite'
import { login } from './login'
import api, { Portal } from '../../worker/index'
test.use({ serviceWorkers: 'block' })
for (const mode of ['удаление черновика', 'подтверждение через редактор'])
  test(
    'Два кабинета · заявка, оплата, возврат, ' + mode + ' и отзыв доступа',
    async ({ browser, page }) => {
      const db = new DatabaseSync(':memory:')
      type Socket = Parameters<Portal['webSocketMessage']>[0]
      const sockets = new Set<Socket>()
      let portal: Portal
      const env = {
        ADMIN_KEY: 'x'.repeat(64),
        PORTAL_VAULT_KEY: 'a'.repeat(64),
        ORIGIN: 'https://test.example',
        LOGIN_LIMIT: { limit: async () => ({ success: true }) },
        PORTAL: { idFromName: () => '', get: () => portal },
      }
      portal = new Portal(
        {
          storage: {
            sql: {
              databaseSize: 0,
              exec(q, ...params) {
                return db.prepare(q).all(...params) as Record<string, string>[]
              },
            },
            transactionSync(action) {
              action()
            },
          },
          getWebSockets: () => Array.from(sockets),
          acceptWebSocket() {},
        },
        env,
      )
      const client = await browser.newPage()
      const errors: string[] = []
      let account: { login: string; password: string } | undefined
      let published = false
      const receipts: string[] = []
      async function connect(tab: Page) {
        tab.on('pageerror', (e) => errors.push(e.message))
        await tab.routeWebSocket('wss://*.workers.dev/**', (ws) => {
          let attachment: object | null = null
          const socket = {
            send: (v: string) => ws.send(v),
            close: (code: number) => ws.close({ code }),
            deserializeAttachment: () => attachment,
            serializeAttachment: (a: object) => {
              attachment = a
            },
          } as unknown as Socket
          sockets.add(socket)
          ws.onClose(() => {
            sockets.delete(socket)
          })
          ws.onMessage((m) => portal.webSocketMessage(socket, String(m)))
        })
        await tab.route('https://*.workers.dev/**', async (route) => {
          const r = route.request()
          const response = await api.fetch(
            new Request(r.url(), {
              method: r.method(),
              body: r.postData() ?? undefined,
              headers: { ...r.headers(), origin: env.ORIGIN },
            }),
            env,
          )
          const body = await response.text()
          if (r.url().endsWith('/client-orders') && r.method() === 'POST' && response.ok) {
            receipts.push(r.headers()['idempotency-key'])
            if (receipts.length === 1) return route.abort('failed')
          }
          if (!response.ok)
            errors.push(
              r.method() +
                ' ' +
                new URL(r.url()).pathname +
                ' ' +
                response.status +
                ' ' +
                JSON.parse(body).error,
            )
          if (r.url().endsWith('/users') && r.method() === 'PUT') account = r.postDataJSON()
          if (r.url().endsWith('/publish') && response.ok) published = true
          await route.fulfill({ status: response.status, contentType: 'application/json', body })
        })
      }
      try {
        await connect(page)
        await connect(client)
        await page.goto('./')
        await login(page)
        await page.evaluate(
          () =>
            new Promise<void>((resolve, reject) => {
              const request = indexedDB.open('basket-sales-v1')
              request.onerror = () => reject(request.error)
              request.onsuccess = () => {
                const database = request.result
                const transaction = database.transaction(['settings', 'products'], 'readwrite')
                const settings = transaction.objectStore('settings')
                const device = settings.get('device')
                device.onsuccess = () =>
                  settings.put({
                    ...device.result,
                    id: 'device',
                    portalKey: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
                  })
                transaction.objectStore('products').put({
                  id: 'access-photo-test',
                  sku: '',
                  name: 'Фото товара',
                  category: 'Тестовая категория',
                  unit: 'шт.',
                  price: 100,
                  vat: 0,
                  pack: 1,
                  stockMode: 'tracked',
                  stock: 10,
                  active: true,
                  photo:
                    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
                  barcode: '',
                  manufacturer: '',
                  description: '',
                  produced: '',
                  expires: '',
                  shelfDays: 0,
                  minimum: 0,
                })
                transaction.oncomplete = () => {
                  database.close()
                  resolve()
                }
                transaction.onerror = () => reject(transaction.error)
              }
            }),
        )
        await page.reload()
        await page.locator('nav a[href="#/clients"]').click()
        await page.getByRole('link', { name: 'Новый клиент' }).first().click()
        await expect(page).toHaveURL(/#\/clients\/new$/)
        await expect(page.locator('[name=name]')).toBeVisible()
        for (const [name, value] of Object.entries({
          name: 'Copy test',
          outlet: 'Copy test',
          contact: 'Test',
          phone: '00000000',
          locality: 'Locality',
          street: 'Street',
          house: '1',
        }))
          await page.locator('[name=' + name + ']').fill(value)
        await page.getByText('Сохранить клиента').click()
        await page.locator('.clientCard a[href^="#/clients/"]').click()
        await expect(page.locator('body')).not.toHaveAttribute('data-busy', 'true')
        await page.getByLabel('Создать логин и пароль').click()

        await expect.poll(() => published || errors.join(',')).toBe(true)
        await client.goto(page.url().split('#')[0])
        await client.locator('[name=login]').fill(account!.login)
        await client.locator('[name=password]').fill(account!.password)
        await client.getByRole('button', { name: 'Войти' }).click()
        await client.getByLabel('Избранное · Фото товара').click()
        await client.getByRole('button', { name: /Добавить Фото товара/ }).click()
        await client.getByText('Быстрый заказ и шаблоны').click()
        client.once('dialog', (d) => d.accept('Среда'))
        await client.getByText('Сохранить корзину как шаблон').click()
        await expect(client.getByText('Среда · 1')).toBeVisible()
        await client.getByRole('button', { name: 'Отправить заявку' }).click()
        await client.setViewportSize({ width: 320, height: 520 })
        const review = client.locator('.orderReview')
        await expect(review.locator('.reviewButtons .primary')).toBeInViewport({ ratio: 1 })
        await client.getByLabel('Комментарий к доставке').fill('Со двора')
        await expect(review.locator('.reviewButtons .primary')).toBeInViewport({ ratio: 1 })
        await client.setViewportSize({ width: 375, height: 812 })
        await client.screenshot({ path: '.local/review.png' })
        await expect(review).toHaveCSS('border-radius', '18px')
        await client.getByRole('dialog').getByRole('button', { name: 'Отправить заявку' }).click()
        await expect.poll(() => receipts.length).toBe(2)
        expect(receipts[0]).toBeTruthy()
        expect(receipts[0]).toBe(receipts[1])
        await expect(client.getByRole('dialog')).toHaveCount(0)
        await client.locator('nav a[href="#/orders"]').click()
        await expect(client.locator('.clientOrderCard')).toHaveCount(1)
        await client.reload()
        await expect(client.locator('.clientOrderCard')).toHaveCount(1)
        const clientURL = page.url()
        await page.setViewportSize({ width: 390, height: 844 })
        await page.locator('nav a[href="#/orders"]').click()
        await page.getByLabel('Период заявок').selectOption('all')
        await expect(page.locator('a.orderRow')).toHaveCount(1)
        await expect(page.locator('a.orderRow')).toContainText('Со двора')
        await expect(client.getByRole('button', { name: 'Открыть PDF' })).toHaveCount(1)
        client.once('dialog', (d) => d.dismiss())
        await client.getByLabel('Удалить заявку').click()
        await expect(client.locator('.clientOrderCard')).toHaveCount(1)
        client.once('dialog', (d) => d.accept())
        await client.getByLabel('Удалить заявку').click()
        await expect(page.locator('a.orderRow')).toHaveCount(0)
        await client.reload()
        await expect(client.getByText('Заявок пока нет.')).toBeVisible()
        await client.locator('nav a[href="#/catalog"]').click()
        await expect(client.getByLabel('Избранное · Фото товара')).toHaveAttribute(
          'aria-pressed',
          'true',
        )
        await client.getByText('Быстрый заказ и шаблоны').click()
        await client.getByText('Среда · 1').click()
        await client.getByRole('button', { name: 'Отправить заявку' }).click()
        await client.getByRole('dialog').getByRole('button', { name: 'Отправить заявку' }).click()
        await expect(client.getByRole('dialog')).toHaveCount(0)
        await client.locator('nav a[href="#/orders"]').click()
        await expect(client.getByRole('button', { name: 'Открыть PDF' })).toHaveCount(1)
        await client.getByLabel('Редактировать заявку').click()
        await client.getByLabel('Увеличить Фото товара').click()
        await client.getByRole('button', { name: 'Сохранить изменения' }).click()
        await client.getByRole('dialog').getByRole('button', { name: 'Сохранить изменения' }).click()
        await expect(client.getByRole('dialog')).toHaveCount(0)
        await client.locator('nav a[href="#/orders"]').click()
        await expect(page.locator('a.orderRow').locator('..')).toContainText('200')
        await client.reload()
        await expect(client.locator('.clientOrderCard')).toContainText('200')
        await page.getByRole('button', { name: 'Принять заявку' }).click()
        await expect(client.locator('.clientOrderCard .tag').first()).toHaveText('Подтверждена')
        await expect(client.locator('.clientOrderCard')).toHaveCount(1)
        await page.locator('a.orderRow').click()
        const orderURL = page.url()
        await client.getByText(/Изменения и доставка/).click()
        client.once('dialog', (d) => d.accept('Перенесите на утро'))
        await client.getByText('Запросить изменение').click()
        await expect(page.getByText('Перенесите на утро')).toBeVisible()
        page.once('dialog', (d) => d.accept())
        await page.getByText('Согласовать', { exact: true }).click()
        await expect(client.getByText(/Согласовано ·/)).toHaveCount(1)
        await page
          .locator('details')
          .filter({ hasText: 'Согласование с клиентом' })
          .evaluate((el) => ((el as HTMLDetailsElement).open = true))
        page.once('dialog', (d) => d.accept('Молоко вместо кефира'))
        await page.getByText('Предложить замену').click()
        await expect(client.getByText('Молоко вместо кефира')).toBeVisible()
        client.once('dialog', (d) => d.accept())
        await client.getByText('Отклонить', { exact: true }).click()
        await expect(page.getByText('Отклонено', { exact: true })).toHaveCount(1)
        await expect(client.getByRole('button', { name: 'Открыть PDF' })).toHaveCount(1)
        page.once('dialog', (d) => d.accept())
        await client.locator('.clientOrderTitle').click()
        await expect(client.locator('dialog[open]')).toBeVisible()
        await page.getByRole('button', { name: /Удалить накладную №/ }).click()
        await expect(client.locator('dialog[open]')).toHaveCount(0)
        await expect(client.getByRole('button', { name: 'Открыть PDF' })).toHaveCount(0)
        await expect(client.locator('.clientOrderCard')).toHaveCount(0)
        await page.goto(page.url().split('#')[0] + '#/profile/backup')
        await page.getByText('Корзина · 1', { exact: true }).click()
        page.once('dialog', (d) => d.accept())
        await page.getByRole('button', { name: 'Восстановить', exact: true }).click()
        await expect(client.getByRole('button', { name: 'Открыть PDF' })).toHaveCount(1)
        await page.goto(orderURL)
        await page.getByRole('button', { name: 'Отгрузить', exact: true }).click()
        await page.getByLabel('Частичная оплата').check()
        await page.locator('dialog input[type=number]').first().fill('80')
        await page.getByRole('button', { name: 'Подтвердить отгрузку' }).click()
        await expect(client.locator('.clientOrderCard')).toContainText('Частично оплачена')
        await client.setViewportSize({ width: 375, height: 812 })
        await client.locator('nav a[href="#/returns"]').click()
        await expect(client.getByRole('button', { name: /Накладная №/ })).toHaveCount(0)
        await client.getByLabel('Добавить возврат').click()
        await client
          .getByRole('button', { name: /Накладная №/ })
          .first()
          .click()
        const controls = client.locator('.returnQuantity > *')
        await expect(controls).toHaveCount(3)
        expect(
          new Set(
            await controls.evaluateAll((nodes) =>
              nodes.map((el) => Math.round(el.getBoundingClientRect().top)),
            ),
          ).size,
        ).toBe(1)
        await client.getByLabel('Увеличить возврат Фото товара').click()
        await client.getByLabel('Причина возврата').selectOption('Брак')
        const quantity = client.getByLabel('Количество к возврату Фото товара')
        await quantity.fill('9999')
        await expect(client.getByText('Проверьте количество и условия возврата.')).toBeVisible()
        await expect(client.locator('dialog button.primary')).toBeDisabled()
        await quantity.fill('1')
        await client.locator('dialog button.primary').click()
        await expect(client.getByText('Заявка на возврат отправлена администратору.')).toBeVisible()
        await expect(client.locator('.returnRequest')).toHaveCount(1)
        const badge = page.locator('nav a[href="#/returns"] em')
        await expect(badge).toHaveText('1')
        await page.locator('nav a[href="#/clients"]').click()
        await page.locator('.clientCard .primary').click()
        await expect(page.locator('.pendingReminder')).toContainText('необработанные возвраты')
        await page.locator('nav a[href="#/returns"]').click()
        const row = page.locator('.returnRequest')
        await expect(row.locator('.requestDetails')).toBeHidden()
        await row.locator('summary').click()
        await expect(row.locator('.requestDetails')).toContainText('Фото товара')
        await expect(row.getByLabel('Проверить и оформить возврат')).toBeVisible()
        await row.getByLabel('Отказать в возврате').click()
        const confirm = page.getByRole('button', { name: 'Подтвердить отказ' })
        await expect(confirm).toBeDisabled()
        await page.getByLabel('Причина отказа').selectOption('Недостаточно информации')
        await confirm.click()
        await expect(row).toHaveCount(0)
        await expect(badge).toHaveCount(0)
        await expect(client.getByText('Причина отказа · Недостаточно информации')).toBeVisible()
        await client.getByLabel('Добавить возврат').click()
        await client
          .getByRole('button', { name: /Накладная №/ })
          .first()
          .click()
        await client.getByLabel('Увеличить возврат Фото товара').click()
        await client.getByLabel('Причина возврата').selectOption('Брак')
        await client.locator('dialog button.primary').click()
        await row.locator('summary').click()
        await row.getByLabel('Проверить и оформить возврат').click()
        await expect(page.locator('.returnForm')).toContainText('Стоимость возврата 100')
        await page.getByRole('button', { name: 'Оформить возврат', exact: true }).click()
        await expect(client.getByRole('heading', { name: 'Акты · 1' })).toBeVisible()
        await client.locator('.clientAct').click()
        const act = client.getByRole('dialog', { name: /Возврат №/ })
        await expect(act).toContainText('Фото товара')
        await expect(act.getByRole('button', { name: 'Открыть PDF' })).toHaveCount(2)
        await client.screenshot({ path: '.local/act.png' })
        await act.getByRole('button', { name: 'Открыть PDF' }).first().click()
        await expect(client.locator('dialog iframe')).toBeVisible()
        await client.keyboard.press('Escape')
        await act.getByRole('button', { name: 'Открыть PDF' }).nth(1).click()
        await expect(client.locator('dialog iframe')).toBeVisible()
        await client.keyboard.press('Escape')
        await client.keyboard.press('Escape')
        await client.locator('nav a[href="#/catalog"]').click()
        await client.getByRole('button', { name: /Добавить Фото товара/ }).click()
        await client.getByRole('button', { name: 'Отправить заявку' }).click()
        await client.getByRole('dialog').getByRole('button', { name: 'Отправить заявку' }).click()
        await expect(client.getByRole('dialog')).toHaveCount(0)
        await client.locator('nav a[href="#/orders"]').click()
        await expect(client.getByLabel('Редактировать заявку')).toBeVisible()
        await client.locator('nav a[href="#/returns"]').click()
        await client.getByLabel('Добавить возврат').click()
        await client
          .getByRole('button', { name: /Накладная №/ })
          .first()
          .click()
        await client.getByLabel('Увеличить возврат Фото товара').click()
        await client.getByLabel('Причина возврата').selectOption('Брак')
        const link = client.getByLabel('Привязать к заявке')
        await link.selectOption({ index: 1 })
        const linkId = await link.inputValue()
        expect(linkId).toBeTruthy()
        await client.reload()
        await expect(link).toHaveValue(linkId)
        await client.locator('dialog button.primary').click()
        await expect(client.getByRole('dialog')).toHaveCount(0)
        await page.locator('nav a[href="#/returns"]').click()
        await row.locator('summary').click()
        await expect(row).toContainText('при подтверждении')
        if (mode === 'подтверждение через редактор') {
          await page.goto(page.url().split('#')[0] + '#/orders/' + linkId)
          await page.getByLabel('Изменить заявку').click()
          await page.getByRole('button', { name: 'Подтвердить заказ' }).click()
        } else {
          await client.locator('nav a[href="#/orders"]').click()
          client.once('dialog', (d) => d.accept())
          await client.getByLabel('Удалить заявку').click()
          await expect(row.getByLabel('Проверить и оформить возврат')).toBeVisible()
          await expect(row).not.toContainText('Связана с заявкой')
          await row.getByLabel('Проверить и оформить возврат').click()
          await page.getByRole('button', { name: 'Оформить возврат', exact: true }).click()
          await client.locator('nav a[href="#/returns"]').click()
        }
        await expect(client.getByRole('heading', { name: 'Акты · 2' })).toBeVisible()
        await expect(client.getByText('Ожидает обработки')).toHaveCount(0)
        await page.goto(clientURL)
        await page.getByLabel('Настроить доступ клиента').click()
        page.once('dialog', (d) => d.accept())
        await page.getByLabel('Отозвать доступ').click()
        await expect(client.locator('[name=login]')).toBeVisible()
        await expect(client.getByRole('alert')).toContainText('Доступ клиента отозван')
        expect(errors).toEqual([])
      } finally {
        await client.close()
        await page.close()
        db.close()
      }
    },
  )

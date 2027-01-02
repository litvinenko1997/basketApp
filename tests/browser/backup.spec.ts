import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { login } from './login'
test.use({ serviceWorkers: 'block' })
test('GitHub · проверка введённого ключа, ошибки доступа, выгрузка и восстановление без секретов', async ({
  page,
}) => {
  const writes: string[] = []
  let revision = 'revision'
  let snapshot = ''
  await page.context().route('https://api.github.com/**', async (route) => {
    const request = route.request()
    if (request.url().includes('portal-key.json'))
      return route.fulfill({ status: 200, json: { key: '0'.repeat(64) } })
    const key = request.headers().authorization
    const url = new URL(request.url())
    const path = url.pathname
    if (key === 'Bearer expired') return route.fulfill({ status: 401, json: {} })
    if (key === 'Bearer noaccess') return route.fulfill({ status: 404, json: {} })
    if (!key?.startsWith('Bearer fixture_')) return route.fulfill({ status: 403, json: {} })
    if (path === '/repos/litvinenko1997/basketBaza')
      return route.fulfill({ json: { private: key !== 'Bearer fixture_public' } })
    if (path.endsWith('/branches/main')) return route.fulfill({ json: { name: 'main' } })
    if (!path.includes('/contents/backups/')) return route.fulfill({ status: 404, json: {} })
    if (request.method() === 'PUT') {
      const payload = request.postDataJSON()
      if (key === 'Bearer fixture_read') return route.fulfill({ status: 403, json: {} })
      snapshot = Buffer.from(payload.content, 'base64').toString('utf8')
      writes.push(path.split('/').pop()!)
      return route.fulfill({ json: { content: { sha: 'revision' } } })
    }
    if (!snapshot) return route.fulfill({ status: 404, json: {} })
    return request.headers().accept.includes('raw')
      ? route.fulfill({ body: snapshot, contentType: 'application/json' })
      : route.fulfill({ json: { sha: revision } })
  })
  await page.route('https://*.workers.dev/**', (route) =>
    route.fulfill({
      json: route.request().url().endsWith('/users')
        ? { users: [] }
        : route.request().url().endsWith('/storage')
          ? { github: true, bytes: 0 }
          : { requests: [] },
    }),
  )
  await page.routeWebSocket('wss://*.workers.dev/**', (socket) =>
    socket.onMessage(() => socket.send('ready')),
  )
  await page.goto('./')
  await login(page)
  await page.locator('nav a[href="#/profile"]').click()
  await page.getByRole('button', { name: 'Копии', exact: true }).click()
  const token = page.locator('#github-token')
  const replace = page.getByRole('button', { name: 'Заменить', exact: true })
  const probe = page.getByText('Тест соединения')
  const status = page.locator('#backup .connectionStatus')
  await token.fill('noaccess')
  await page.getByText('Сохранить настройки').click()
  await expect(token).toHaveValue('••••••••••••••••')
  await probe.click()
  await expect(status).toContainText('404')
  await expect(status).toContainText('basketBaza')
  await replace.click()
  await token.fill('temporary')
  await page.getByRole('button', { name: 'Отмена', exact: true }).click()
  await expect(token).toHaveValue('••••••••••••••••')
  await replace.click()
  for (const [key, reason] of [
    ['expired', '401'],
    ['forbidden', '403'],
    ['fixture_public', 'приватный репозиторий'],
    ['fixture_read', 'ветка доступны'],
  ]) {
    await token.fill(key)
    await probe.click()
    await expect(status).toContainText(reason)
  }
  expect(writes).toEqual([])
  await page.locator('[name=branch]').fill('missing')
  await probe.click()
  await expect(status).toContainText('Ветка «missing»')
  await page.locator('[name=branch]').fill('main')
  await page.getByText('Сохранить настройки').click()
  await expect(token).toHaveValue('••••••••••••••••')
  const upload = page.getByText('Выгрузить', { exact: true })
  await upload.click()
  await expect(page.getByRole('alert')).toContainText('Отказ в записи')
  await replace.click()
  await token.fill('  fixture_write  ')
  await probe.click()
  await expect(status).toContainText('ветка доступны')
  await expect(upload).toBeDisabled()
  await page.getByText('Сохранить настройки').click()
  await expect(token).toHaveValue('••••••••••••••••')
  await upload.click()
  await expect(page.getByRole('alert')).toContainText('отправлен')
  expect(writes).toHaveLength(2)
  expect(writes[0]).toMatch(/^basket-backup-\d{4}-\d{2}-\d{2}\.json$/)
  expect(writes[1]).toBe('latest.json')
  expect(snapshot).not.toContain('fixture_')
  expect(JSON.parse(snapshot).orders).toHaveLength(0)
  const dl = page.waitForEvent('download')
  await page.getByText('Экспорт JSON').click()
  expect(readFileSync(await (await dl).path(), 'utf8')).not.toContain('fixture_')
  await page.getByText('Загрузить', { exact: true }).click()
  await expect(page.getByText('Заменить данные')).toBeVisible()
  revision = 'newer'
  await page.getByText('Заменить данные').click()
  await expect(page.getByRole('alert')).toContainText('Копия изменилась')
  await page.keyboard.press('Escape')
  await page.reload()
  await page.getByRole('button', { name: 'Копии', exact: true }).click()
  await expect(token).toHaveValue('••••••••••••••••')
  await expect(token).not.toHaveAttribute('name', 'token')
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.getByText('Удалить токен').click()
  await expect(token).toHaveValue('••••••••••••••••')
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByText('Удалить токен').click()
  await expect(token).toHaveValue('')
  await expect(page.getByText('Нет токена')).toBeVisible()
  await expect(page.locator('[name=automatic]')).not.toBeChecked()
})

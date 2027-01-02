import { adminApi } from './adminApi'
import { passwordDigest } from './passwordDigest'
import { removeAuthWhitespace } from './removeAuthWhitespace'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { db } from '@/shared/db/db'
import { remoteSha } from '@/features/sync/remoteSha'
import { readSnapshot } from '@/features/sync/readSnapshot'
import { restoreBackup } from '@/features/sync/restoreBackup'
export async function cloudLogin(values: FormData, password: string) {
  const device = await getDevice()
  const mode = values.get('mode')
  const setup = mode === 'reset' || mode === 'register'
  if (setup && password !== removeAuthWhitespace(String(values.get('repeat') || '')))
    throw Error('Пароли не совпадают')
  const pat = String(values.get('activationToken') || '').trim()
  let result = await adminApi(setup ? { action: mode, password, pat } : { action: 'login', password })
  if (
    !result &&
    device.digest &&
    (device.portalKey || device.token) &&
    (await passwordDigest(password, device.salt)) === device.digest
  ) {
    result = await adminApi({
      action: 'register',
      password,
      proof: device.portalKey || '',
      pat: device.portalKey ? '' : device.token,
    })
  }
  if (!result) {
    window.dispatchEvent(new Event('basket:setup'))
    throw Error('Для первого входа подтвердите доступ к basketBaza один раз.')
  }
  const salt = crypto.randomUUID()
  await updateDevice({
    initialized: true,
    salt,
    digest: await passwordDigest(password, salt),
    adminSession: result.session,
    portalKey: result.backup || device.portalKey ? result.session : device.portalKey,
    ...(setup && values.get('rememberToken') === 'on' ? { token: pat } : {}),
  })
  if (
    result.backup &&
    !device.lastRemote &&
    !(await db.clients.count()) &&
    !(await db.orders.count()) &&
    !(await db.products.count()) &&
    !(await db.returns.count()) &&
    !(await db.settings.get('profile')) &&
    !(await db.settings.get('workspace')) &&
    !(await db.trash.count())
  ) {
    const fresh = await getDevice()
    const sha = await remoteSha(fresh, 'latest.json')
    if (sha) {
      const snapshot = await readSnapshot(fresh)
      if (sha !== (await remoteSha(fresh, 'latest.json')))
        throw Error('Копия изменилась. Повторите вход.')
      await restoreBackup(snapshot, sha, true)
    }
  }
}

import { defaultDevice } from '@/shared/db/defaultDevice'
import { getDevice } from '@/shared/db/getDevice'
import { db } from '@/shared/db/db'
import { githubRequest } from '@/features/sync/githubRequest'
import { passwordDigest } from './passwordDigest'
import { removeAuthWhitespace } from './removeAuthWhitespace'

export async function activateAdmin(values: FormData, password: string) {
  const token = String(values.get('activationToken') ?? '').trim()
  if (!token) throw Error('Для первого входа подтвердите доступ к basketBaza')
  if (password.length < 8 || password.length > 128)
    throw Error('Пароль должен содержать от 8 до 128 символов')
  if (password !== removeAuthWhitespace(String(values.get('repeat') ?? '')))
    throw Error('Пароли не совпадают')
  const response = await githubRequest(
    { ...defaultDevice, token },
    '/contents/portal-key.json?ref=main',
    'GET',
    undefined,
    true,
  )
  const key = response.ok ? (await response.json().catch(() => null))?.key : null
  if (typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key))
    throw Error('Не удалось подтвердить доступ к приватной базе basketBaza')
  const salt = crypto.randomUUID()
  const digest = await passwordDigest(password, salt)
  await db.transaction('rw', db.settings, async () => {
    const device = await getDevice()
    if (device.digest) throw Error('Пароль уже задан. Войдите с личным паролем.')
    const remember = values.get('rememberToken') === 'on'
    await db.settings.put({
      ...device,
      initialized: true,
      salt,
      digest,
      ...(remember
        ? {
            token,
            portalKey: key,
            github: {
              ...device.github,
              owner: defaultDevice.github.owner,
              repo: defaultDevice.github.repo,
              branch: 'main',
            },
          }
        : {}),
    })
  })
}

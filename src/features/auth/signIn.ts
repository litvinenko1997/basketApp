import { passwordDigest } from '@/features/auth/passwordDigest'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'

export async function signIn(form: HTMLFormElement) {
  const values = new FormData(form)
  const password = String(values.get('password'))
  const device = await getDevice()
  if (
    values.get('login') !== 'admin' ||
    (device.digest ? await passwordDigest(password, device.salt) : password) !==
      (device.digest || 'admin')
  )
    throw Error('Неверный логин или пароль')

  await updateDevice({ initialized: true })
  localStorage.setItem('basket.session', 'admin')
  window.dispatchEvent(new Event('basket:auth'))
}

import { passwordDigest } from '@/features/auth/passwordDigest'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
export async function changePassword(form: HTMLFormElement) {
  const values = new FormData(form)
  const current = String(values.get('old'))
  const next = String(values.get('next'))
  const device = await getDevice()
  if (
    (device.digest ? await passwordDigest(current, device.salt) : current) !== (device.digest || 'admin')
  )
    throw Error('Текущий пароль неверен')
  if (next !== values.get('repeat') || next.length < 8)
    throw Error('Проверьте новый пароль и его подтверждение')
  const salt = crypto.randomUUID()
  await updateDevice({ salt, digest: await passwordDigest(next, salt) })
  form.reset()
}

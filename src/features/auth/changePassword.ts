import { passwordDigest } from '@/features/auth/passwordDigest'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { removeAuthWhitespace } from './removeAuthWhitespace'
export async function changePassword(form: HTMLFormElement) {
  const values = new FormData(form)
  const current = removeAuthWhitespace(String(values.get('old') ?? ''))
  const next = removeAuthWhitespace(String(values.get('next') ?? ''))
  const repeat = removeAuthWhitespace(String(values.get('repeat') ?? ''))
  const device = await getDevice()
  if (!current) throw Error('Введите текущий пароль')
  if (
    (device.digest ? await passwordDigest(current, device.salt) : current) !==
    (device.digest || '244383')
  )
    throw Error('Текущий пароль неверен')
  if (next.length < 8 || next.length > 128)
    throw Error('Новый пароль должен содержать от 8 до 128 символов')
  if (next !== repeat) throw Error('Новые пароли не совпадают')
  const salt = crypto.randomUUID()
  await updateDevice({ salt, digest: await passwordDigest(next, salt) })
  form.reset()
}

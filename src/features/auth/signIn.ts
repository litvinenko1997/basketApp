import { passwordDigest } from '@/features/auth/passwordDigest'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { ClientAccount, LoginCredentials, adminLogin } from '@/types/UserAccount'
import { getUserAccounts } from '@/features/clients/getUserAccounts'
import { removeAuthWhitespace } from './removeAuthWhitespace'
import { createClientSession } from './clientSession'

export async function signIn(form: HTMLFormElement) {
  const values = new FormData(form)
  const credentials = LoginCredentials.safeParse({
    login: removeAuthWhitespace(String(values.get('login') ?? '')),
    password: removeAuthWhitespace(String(values.get('password') ?? '')),
  })
  if (!credentials.success) throw Error(credentials.error.issues[0]?.message ?? 'Проверьте данные входа')
  const { login, password } = credentials.data
  const device = await getDevice()
  if (
    login === adminLogin &&
    (device.digest ? await passwordDigest(password, device.salt) : password) ===
      (device.digest || '244383')
  ) {
    await updateDevice({ initialized: true })
    if (import.meta.env.DEV) await getUserAccounts()
    localStorage.setItem('basket.session', 'admin')
  } else {
    if (!import.meta.env.DEV && !device.token)
      throw Error(
        'Нет доступа к базе учётных записей клиентов: в этом браузере не настроено соединение с приватным репозиторием. PAT должен оставаться на устройстве администратора; для входа клиентов с других устройств нужен промежуточный сервис.',
      )
    const account = (await getUserAccounts()).find(
      (user): user is ClientAccount =>
        user.role === 'user' && user.login === login && user.password === password,
    )
    if (!account)
      throw Error(
        'Неверный логин или пароль. Если данные взяты из карточки клиента, синхронизируйте доступ с JSON-базой в админке и попробуйте снова.',
      )
    localStorage.setItem('basket.session', createClientSession(account))
  }
  window.dispatchEvent(new Event('basket:auth'))
}

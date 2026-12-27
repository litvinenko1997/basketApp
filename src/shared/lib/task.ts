import { notify } from '@/shared/lib/notify'
import { navigate } from '@/shared/lib/navigate'
import { ZodError } from 'zod'
export async function task(action: () => Promise<unknown>, message = '', path?: string) {
  if (document.body.dataset.busy) return
  document.body.dataset.busy = 'true'
  try {
    await action()
    if (path !== undefined) navigate(path)
    if (message) notify(message)
  } catch (err) {
    notify(
      err instanceof ZodError
        ? 'Проверьте данные: ' + err.issues[0]?.path.join('.') + ' — неверное значение'
        : err instanceof Error
          ? err.message
          : 'Не удалось завершить действие',
      true,
    )
  } finally {
    delete document.body.dataset.busy
  }
}

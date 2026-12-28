import type { Device } from '@/types/Device'
export function githubError(res: Response, device: Device, resource: string, method: string) {
  const { owner, repo, branch } = device.github
  const code = 'GitHub ' + res.status + '. '
  const rights =
    'Для ' +
    owner +
    '/' +
    repo +
    ' выберите Repository access → Only select repositories, добавьте именно ' +
    repo +
    ' и разрешите Contents → Read and write. Режим Public repositories не открывает приватную базу.'
  if (res.status === 401)
    return code + 'Токен отклонён. Проверьте, что он скопирован полностью, не отозван и не истёк.'
  if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0'))
    return code + 'Исчерпан лимит запросов. Повторите позже.'
  if (res.status === 403)
    return (
      code +
      (method === 'PUT'
        ? 'Отказ в записи. Проверьте также ограничения ветки. '
        : 'Нет доступа к чтению. ') +
      rights
    )
  if (res.status === 404) {
    if (!resource) return code + 'Репозиторий не найден или недоступен этому токену. ' + rights
    if (resource.startsWith('/branches/'))
      return code + 'Ветка «' + branch + '» недоступна. Проверьте её название и право Contents.'
    return (
      code +
      (method === 'PUT'
        ? 'Нет доступа к записи. ' + rights
        : 'Файл копии не найден. Проверьте папку в профиле.')
    )
  }
  if (res.status === 409) return code + 'Копия уже изменена. Сначала загрузите её.'
  if (res.status === 422) return code + 'Проверьте ветку, размер и версию файла.'
  return code + 'Повторите попытку позже.'
}

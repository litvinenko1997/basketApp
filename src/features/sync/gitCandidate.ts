import { GitSettings } from '@/types/GitSettings'
import type { Device } from '@/types/Device'
import { day } from '@/shared/lib/day'
export function gitCandidate(form: HTMLFormElement, current: Device): Device {
  const data = new FormData(form)
  const result = GitSettings.safeParse({
    owner: String(data.get('owner') ?? '').trim(),
    repo: String(data.get('repo') ?? '')
      .trim()
      .replace(/\.git$/i, ''),
    branch: String(data.get('branch') ?? '').trim(),
    path: String(data.get('path') ?? '')
      .trim()
      .replace(/^\/+|\/+$/g, ''),
    includePdf: true,
  })
  if (!result.success)
    throw Error(
      'Проверьте адрес GitHub. Пример для basket — litvinenko1997, basketBaza, main, backups. Укажите имя репозитория без ссылки.',
    )
  const github = result.data
  const changed =
    github.owner !== current.github.owner ||
    github.repo !== current.github.repo ||
    github.path !== current.github.path ||
    github.branch !== current.github.branch
  const token =
    String(data.get('token') ?? '')
      .trim()
      .replace(/^Bearer\s+/i, '') || (changed ? '' : current.token)
  if (changed && !token && current.token) throw Error('Для смены адреса введите токен заново')
  if (token && !/^[a-zA-Z0-9_]+$/.test(token))
    throw Error('Вставьте только токен без кавычек, пробелов и названия.')

  const publicToken =
    String(data.get('publicToken') ?? '')
      .trim()
      .replace(/^Bearer\s+/i, '') || current.publicToken || ''
  if (publicToken && !/^[a-zA-Z0-9_]+$/.test(publicToken))
    throw Error('Публичный токен содержит недопустимые символы.')

  return {
    ...current,
    github,
    token,
    publicToken,
    automatic: data.has('automatic'),
    lastRemote: changed ? '' : current.lastRemote,
    lastDay: current.lastDay || day(),
  }
}

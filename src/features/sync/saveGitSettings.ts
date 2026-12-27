import { GitSettings } from '@/types/GitSettings'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { day } from '@/shared/lib/day'
export async function saveGitSettings(form: HTMLFormElement) {
  const data = new FormData(form),
    current = await getDevice()
  const github = GitSettings.parse({
    owner: data.get('owner'),
    repo: data.get('repo'),
    branch: data.get('branch'),
    path: data.get('path'),
    includePdf: data.has('includePdf'),
  })
  const changed =
    github.owner !== current.github.owner ||
    github.repo !== current.github.repo ||
    github.path !== current.github.path ||
    github.branch !== current.github.branch
  const token = String(data.get('token')).trim() || (changed ? '' : current.token)
  if (changed && !token && current.token) throw Error('Для смены адреса введите токен заново')
  await updateDevice({
    github,
    automatic: data.has('automatic'),
    token,
    lastRemote: changed ? '' : current.lastRemote,
    lastDay: current.lastDay || day(),
  })
  const field = form.elements.namedItem('token')
  if (field instanceof HTMLInputElement) field.value = ''
}

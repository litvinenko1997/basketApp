import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { gitCandidate } from '@/features/sync/gitCandidate'
export async function saveGitSettings(form: HTMLFormElement) {
  const { github, token, publicToken, automatic, lastRemote, lastDay } = gitCandidate(form, await getDevice())
  await updateDevice({ github, token, publicToken, automatic, lastRemote, lastDay })
  // Очищаем поля токенов после сохранения
  for (const name of ['token', 'publicToken']) {
    const field = form.elements.namedItem(name)
    if (field instanceof HTMLInputElement) field.value = ''
  }
}

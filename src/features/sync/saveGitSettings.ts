import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { gitCandidate } from '@/features/sync/gitCandidate'
export async function saveGitSettings(form: HTMLFormElement) {
  const { github, token, automatic, lastRemote, lastDay } = gitCandidate(form, await getDevice())
  await updateDevice({ github, token, automatic, lastRemote, lastDay })
  const field = form.elements.namedItem('token')
  if (field instanceof HTMLInputElement) field.value = ''
}

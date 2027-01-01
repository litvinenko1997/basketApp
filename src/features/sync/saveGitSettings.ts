import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { gitCandidate } from '@/features/sync/gitCandidate'
export async function saveGitSettings(form: HTMLFormElement) {
  const { github, token, portalKey, automatic, lastRemote, lastDay } = gitCandidate(
    form,
    await getDevice(),
  )
  await updateDevice({ github, token, portalKey, automatic, lastRemote, lastDay })
}

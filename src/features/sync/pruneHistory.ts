import type { Device } from '@/types/Device'
import { githubRequest } from './githubRequest'
import { readSnapshot } from './readSnapshot'
import { backupContent } from './backupContent'
import { pruneBackup } from '@/features/removal/pruneBackup'
import { partHash } from './partHash'
export async function pruneHistory(device: Device) {
  const { path, branch } = device.github
  if (!device.pending?.length) return
  const treeUrl = '/git/trees/' + encodeURIComponent(branch) + '?recursive=1'
  const listing: { tree: { path: string; sha: string; type: string }[]; truncated: boolean } = await (
    await githubRequest(device, treeUrl)
  ).json()
  if (listing.truncated) throw Error('Список файлов GitHub неполный. Очистка копий не завершена.')
  const files = listing.tree
    .filter((e) => e.type === 'blob' && e.path.startsWith(path + '/'))
    .map((e) => ({ ...e, name: e.path.slice(path.length + 1) }))
  const used = new Set<string>()
  for (const entry of files.filter((f) =>
    /^(latest|basket-backup-\d{4}-\d{2}-\d{2})\.json$/.test(f.name),
  )) {
    const parts = new Set<string>()
    const snapshot = await readSnapshot(device, entry.name, parts)
    const clean = pruneBackup(snapshot, device.pending)
    if (JSON.stringify(snapshot) === JSON.stringify(clean)) {
      parts.forEach((hash) => used.add(hash))
      continue
    }
    if (entry.name === 'latest.json')
      throw Error('Текущая копия изменилась во время очистки. Повторите выгрузку.')
    const content = await backupContent(device, new TextEncoder().encode(JSON.stringify(clean)), used)
    await githubRequest(
      device,
      '/contents/' + entry.path,
      'PUT',
      JSON.stringify({ message: 'basket · обновление архивной копии', branch, sha: entry.sha, content }),
    )
  }
  const obsolete = files.filter(
    (f) => /^parts\/[a-f0-9]{64}\.bin$/.test(f.name) && !used.has(f.name.slice(6, -4)),
  )
  if (!obsolete.length) return
  // Перед удалением частей проверяем все актуальные манифесты, в том числе записанные другим устройством.
  const check: { tree: { path: string; sha: string }[]; truncated: boolean } = await (
    await githubRequest(device, treeUrl)
  ).json()
  if (check.truncated) throw Error('Не удалось проверить части копий')
  for (const entry of check.tree.filter(
    (f) => f.path.startsWith(path + '/') && f.path.endsWith('.json'),
  )) {
    const res = await githubRequest(
      device,
      '/contents/' + entry.path + '?ref=' + encodeURIComponent(branch),
      'GET',
      undefined,
      true,
    )
    const json: unknown = await res.json()
    if (json && typeof json === 'object' && 'parts' in json && Array.isArray(json.parts))
      for (const hash of json.parts) if (typeof hash === 'string') used.add(hash)
  }
  for (const entry of obsolete)
    if (!used.has(entry.name.slice(6, -4))) {
      const raw = await githubRequest(
        device,
        '/contents/' + entry.path + '?ref=' + encodeURIComponent(branch),
        'GET',
        undefined,
        true,
      )
      const hash = await partHash(new Uint8Array(await raw.arrayBuffer()))
      if (hash !== entry.name.slice(6, -4)) continue
      await githubRequest(
        device,
        '/contents/' + entry.path,
        'DELETE',
        JSON.stringify({ message: 'basket · удаление неиспользуемой части', branch, sha: entry.sha }),
      )
    }
}

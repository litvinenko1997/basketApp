import type { Device } from '@/types/Device'
import { githubRequest } from '@/features/sync/githubRequest'
import { validateBackup } from '@/features/sync/validateBackup'
import { partHash } from '@/features/sync/partHash'
import { z } from 'zod'
export async function readSnapshot(device: Device, file = 'latest.json', used?: Set<string>) {
  const path = '/contents/' + device.github.path + '/',
    ref = '?ref=' + encodeURIComponent(device.github.branch)
  const json: unknown = await (
    await githubRequest(device, path + file + ref, 'GET', undefined, true)
  ).json()
  if (!json || typeof json !== 'object' || !('format' in json) || json.format !== 'basket-parts')
    return validateBackup(json)
  const manifest = z
    .object({
      version: z.literal(1),
      size: z.number().int().positive(),
      parts: z
        .array(z.string().regex(/^[0-9a-f]{64}$/))
        .min(1)
        .max(1000),
    })
    .parse(json)
  if (manifest.parts.length !== Math.ceil(manifest.size / 8_000_000))
    throw Error('Неверное количество частей копии')
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const content: string[] = []
  let length = 0
  for (const hash of manifest.parts) {
    used?.add(hash)
    const res = await githubRequest(
      device,
      path + 'parts/' + hash + '.bin' + ref,
      'GET',
      undefined,
      true,
    )
    const part = new Uint8Array(await res.arrayBuffer())
    if (part.length !== Math.min(8_000_000, manifest.size - length) || (await partHash(part)) !== hash)
      throw Error('Часть копии повреждена. Восстановление остановлено.')
    length += part.length
    content.push(decoder.decode(part, { stream: true }))
  }
  content.push(decoder.decode())
  return validateBackup(JSON.parse(content.join('')))
}

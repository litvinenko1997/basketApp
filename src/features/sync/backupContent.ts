import type { Device } from '@/types/Device'
import { githubRequest } from '@/features/sync/githubRequest'
import { base64 } from '@/shared/lib/base64'
import { partHash } from '@/features/sync/partHash'
import { remoteSha } from '@/features/sync/remoteSha'
export async function backupContent(device: Device, bytes: Uint8Array<ArrayBuffer>, used?: Set<string>) {
  const size = 8_000_000
  if (bytes.length <= size) return base64(bytes)
  const parts: string[] = []
  for (let i = 0; i < bytes.length; i += size) {
    const part = bytes.subarray(i, i + size)
    const hash = await partHash(part)
    const file = 'parts/' + hash + '.bin'
    if (!(await remoteSha(device, file)))
      await githubRequest(
        device,
        '/contents/' + device.github.path + '/' + file,
        'PUT',
        JSON.stringify({
          message: 'basket · часть копии',
          branch: device.github.branch,
          content: base64(part),
        }),
      )
    parts.push(hash)
    used?.add(hash)
  }
  return base64(
    new TextEncoder().encode(
      JSON.stringify({ format: 'basket-parts', version: 1, size: bytes.length, parts }),
    ),
  )
}

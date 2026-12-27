import 'fake-indexeddb/auto'
import { test, expect, vi } from 'vitest'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { uploadBackup } from '@/features/sync/uploadBackup'
import { downloadBackup } from '@/features/sync/downloadBackup'
import { nightlyBackup } from '@/features/sync/nightlyBackup'
import { day } from '@/shared/lib/day'
import { db } from '@/shared/db/db'
import { profile } from '@/shared/db/profile'
test('Contents API — приватность, UTF-8, версия, обе копии и пропущенная полночь', async () => {
  vi.stubGlobal('navigator', { onLine: true })
  const files = new Map<string, string>()
  let locked = false
  const writes: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, options: RequestInit) => {
      const path = new URL(url).pathname
      if (!path.includes('/contents/')) return Response.json({ private: locked })
      const file = path.split('/').pop()!
      if (options.method === 'PUT') {
        const data = JSON.parse(String(options.body))
        if (files.has(file)) expect(data.sha).toBe('version-1')
        const body = Buffer.from(data.content, 'base64').toString('utf8')
        expect(body).not.toContain('local-test-secret')
        files.set(file, body)
        writes.push(file)
        return Response.json({ content: { sha: 'version-1' } })
      }
      if (!files.has(file)) return new Response(null, { status: 404 })
      if (new Headers(options.headers).get('accept')?.includes('raw'))
        return new Response(files.get(file))
      return Response.json({ sha: 'version-1' })
    }),
  )
  try {
    await updateDevice({ token: 'local-test-secret', automatic: true, lastDay: day(-1) })
    await db.settings.put({ ...profile, company: 'Кириллица' })
    await expect(uploadBackup()).rejects.toThrow('приватный')
    expect(files.size).toBe(0)
    locked = true
    await nightlyBackup()
    expect(writes).toEqual(['basket-backup-' + day() + '.json', 'latest.json'])
    expect((await getDevice()).lastDay).toBe(day())
    expect((await downloadBackup()).snapshot.settings.company).toBe('Кириллица')
    await uploadBackup()
    expect(writes).toHaveLength(4)
    await updateDevice({ lastRemote: 'older', lastDay: day(-1) })
    await expect(uploadBackup(true)).rejects.toThrow('другая версия')
    expect(writes).toHaveLength(4)
  } finally {
    vi.unstubAllGlobals()
  }
})

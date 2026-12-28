import { test, expect, vi } from 'vitest'
import { backupContent } from '@/features/sync/backupContent'
import { readSnapshot } from '@/features/sync/readSnapshot'
import { defaultDevice } from '@/shared/db/defaultDevice'
import { profile } from '@/shared/db/profile'
import { githubRequest } from '@/features/sync/githubRequest'
vi.mock('@/features/sync/githubRequest', () => ({ githubRequest: vi.fn() }))
test('Многочастная копия, символ на границе частей и отказ от повреждённого файла', async () => {
  const documents = new Map<string, Uint8Array<ArrayBuffer>>()
  vi.mocked(githubRequest).mockImplementation(async (_device, url = '', method = 'GET', body, raw) => {
    const file = url.split('?')[0]
    if (method === 'PUT') {
      documents.set(file, Uint8Array.from(Buffer.from(JSON.parse(body!).content, 'base64')))
      return new Response('{}')
    }
    const bytes = documents.get(file)
    if (!bytes) return new Response('missing', { status: 404 })
    return raw ? new Response(bytes) : Response.json({ sha: 'saved' })
  })
  const snapshot = {
    format: 'basket',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: { ...profile, details: 'Я'.repeat(4_000_100) },
    github: defaultDevice.github,
    clients: [],
    products: [],
    orders: [],
    returns: [],
    invoices: [],
    syncLogs: [],
  }
  const bytes = new TextEncoder().encode(JSON.stringify(snapshot))
  const content = await backupContent(defaultDevice, bytes)
  expect(documents.size).toBe(2)
  documents.set('/contents/backups/latest.json', Uint8Array.from(Buffer.from(content, 'base64')))
  const restored = await readSnapshot(defaultDevice)
  expect(restored.settings.details === snapshot.settings.details).toBe(true)
  expect(await backupContent(defaultDevice, bytes)).toEqual(content)
  documents.values().next().value![14] ^= 1
  await expect(readSnapshot(defaultDevice)).rejects.toThrow(/повреждена/)
}, 20000)

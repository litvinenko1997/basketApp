import 'fake-indexeddb/auto'
import { test, expect, vi, beforeEach } from 'vitest'
import { attempts } from '@/features/clients/portalCache'
import { sendPortalRequest, QueuedRequest } from '@/features/clients/sendPortalRequest'
import { portalFetch } from '@/features/clients/portalFetch'
vi.mock('@/features/clients/portalFetch', () => ({ portalFetch: vi.fn() }))
const network = vi.mocked(portalFetch)
const path = '/api/client-orders'
const input = { clientId: 'client', sessionId: 'session', items: [{ productId: 'bread', qty: 1 }] }
beforeEach(async () => {
  network.mockReset()
  await attempts.clear()
})
test('После потери подтверждения повтор использует прежний ключ и удаляет запись только после приёма', async () => {
  const request = {
    id: crypto.randomUUID(),
    clientId: input.clientId,
    createdAt: new Date().toISOString(),
    deliveryDate: '2027-01-03',
    items: input.items,
  }
  network
    .mockRejectedValueOnce(Error('offline'))
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json({ request }))
  await expect(sendPortalRequest(path, input)).rejects.toBeInstanceOf(QueuedRequest)
  const [row] = await attempts.toArray()
  expect(row.queued).toBe(true)
  await expect(sendPortalRequest(path, input, row.nonce)).rejects.toBeInstanceOf(QueuedRequest)
  expect(await attempts.count()).toBe(1)
  await expect(sendPortalRequest(path, input, row.nonce)).resolves.toEqual(request)
  expect(await attempts.count()).toBe(0)
  for (const call of network.mock.calls)
    expect(new Headers(call[2].headers).get('Idempotency-Key')).toBe(row.nonce)
  await expect(sendPortalRequest(path, input, row.nonce)).rejects.toThrow('уже обработана')
  expect(network).toHaveBeenCalledTimes(3)
})
test('Отказ без JSON останавливает автоповтор, временная ошибка сохраняет очередь', async () => {
  network
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 403 }))
  await expect(sendPortalRequest(path, input)).rejects.toBeInstanceOf(QueuedRequest)
  const [row] = await attempts.toArray()
  await expect(sendPortalRequest(path, input, row.nonce)).rejects.toThrow('403')
  expect((await attempts.toArray())[0].error).toContain('403')
})

import { describe, expect, it } from 'vitest'
import { ClientReturnRequest } from '@/types/ClientReturnRequest'

const request = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  clientId: 'client',
  orderId: 'invoice',
  createdAt: '2026-03-10T12:00:00.000Z',
  items: [{ productId: 'sku', qty: 1 }],
  reason: 'Брак',
  resolution: 'Обмен',
  comment: '',
}

describe('ClientReturnRequest', () => {
  it('treats legacy requests as pending', () => {
    expect(ClientReturnRequest.parse(request).status).toBe('pending')
  })

  it('keeps the rejection reason for the client', () => {
    expect(
      ClientReturnRequest.parse({
        ...request,
        status: 'rejected',
        rejectionReason: 'Истёк срок возврата',
      }),
    ).toMatchObject({ status: 'rejected', rejectionReason: 'Истёк срок возврата' })
  })
})

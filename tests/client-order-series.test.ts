import { describe, expect, it } from 'vitest'
import {
  ClientOrderDeleteSubmission,
  ClientOrderEditSubmission,
  ClientOrderRequest,
} from '@/types/ClientOrderRequest'

describe('client order series operations', () => {
  it('accepts one-only and following-series edit scopes', () => {
    expect(
      ClientOrderEditSubmission.parse({
        clientId: 'client-1',
        sessionId: 'session-1',
        requestId: '123e4567-e89b-12d3-a456-426614174000',
        items: [{ productId: 'product-1', qty: 2 }],
        scope: 'following',
      }).scope,
    ).toBe('following')
  })

  it('accepts scoped deletion and preserves repeat metadata', () => {
    expect(
      ClientOrderDeleteSubmission.parse({
        clientId: 'client-1',
        sessionId: 'session-1',
        requestId: '123e4567-e89b-12d3-a456-426614174000',
        scope: 'following',
      }).scope,
    ).toBe('following')

    const request = ClientOrderRequest.parse({
      id: '123e4567-e89b-12d3-a456-426614174000',
      clientId: 'client-1',
      createdAt: '2026-12-31T10:00:00.000Z',
      deliveryDate: '2027-01-01',
      items: [{ productId: 'product-1', qty: 2 }],
      seriesId: '123e4567-e89b-12d3-a456-426614174001',
      repeatStep: 1,
      repeatUntil: '2027-01-05',
      repeatWeekdays: false,
    })
    expect(request.repeatStep).toBe(1)
  })
})

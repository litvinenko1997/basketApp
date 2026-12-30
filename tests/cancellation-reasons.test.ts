import { describe, expect, it } from 'vitest'
import { cancellationReasons } from '@/entities/orders/cancellationReasons'

describe('order cancellation reasons', () => {
  it('offers common debt and stock reasons', () => {
    expect(cancellationReasons).toContain('Не можем отгрузить из-за долга')
    expect(cancellationReasons).toContain('Нет товара на складе')
  })

  it('allows a custom reason through the form', () => {
    expect(cancellationReasons).toContain('Другая причина')
  })
})

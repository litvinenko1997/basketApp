import type { PaymentTerm } from '@/types/PaymentTerm'
import { paymentTerm } from '@/entities/orders/paymentTerm'
export function paymentLabel(value: { term?: PaymentTerm; days: number }) {
  return paymentTerm(value) === 'Отсрочка' ? 'Отсрочка ' + value.days + ' дн.' : paymentTerm(value)
}

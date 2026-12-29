import type { PaymentTerm } from '@/types/PaymentTerm'
export function paymentTerm(value?: { term?: PaymentTerm; days: number }): PaymentTerm {
  return value?.term ?? (value?.days ? 'Отсрочка' : 'При получении')
}

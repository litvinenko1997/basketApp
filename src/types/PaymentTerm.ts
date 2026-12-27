import { z } from 'zod'
export const PaymentTerm = z.enum([
  'Оплата сразу',
  'При получении',
  'Предоплата',
  'Частичная предоплата',
  'Отсрочка',
])
export type PaymentTerm = z.infer<typeof PaymentTerm>

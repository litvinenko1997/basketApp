import { z } from 'zod'
export const PaymentChange = z
  .object({
    split: z.object({ cash: z.number(), transfer: z.number(), bank: z.number() }).optional(),
    at: z.iso.datetime(),
    date: z.iso.date(),
    before: z.number().nonnegative(),
    after: z.number().nonnegative(),
  })
  .strict()
export type PaymentChange = z.infer<typeof PaymentChange>

import { z } from 'zod'
export const CreditTransfer = z
  .object({ id: z.string().min(1), number: z.string().min(1), amount: z.number().finite() })
  .strict()
export type CreditTransfer = z.infer<typeof CreditTransfer>

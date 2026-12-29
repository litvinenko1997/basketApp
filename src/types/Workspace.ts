import { PaymentTerm } from './PaymentTerm'
import { z } from 'zod'
import { Line } from '@/types/Line'
export const Workspace = z
  .object({
    id: z.literal('workspace'),
    clientId: z.string(),
    date: z.iso.date(),
    comment: z.string(),
    term: PaymentTerm.optional(),
    days: z.number().min(0).max(365),
    discount: z.number().min(0).max(100),
    lines: z.array(Line),
    includedReturnIds: z.array(z.string().min(1)).optional(),
  })
  .strict()
export type Workspace = z.infer<typeof Workspace>

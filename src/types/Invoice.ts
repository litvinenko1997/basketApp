import { Party } from './Party'
import { Settings } from './Settings'
import { z } from 'zod'
import { StatementRange } from './StatementRange'
export const Invoice = z
  .object({
    id: z.string().min(1),
    number: z.string(),
    date: z.iso.date(),
    clientId: z.string(),
    customer: z.string(),
    total: z.number().nonnegative(),
    status: z.string(),
    kind: z.enum(['order', 'return', 'summary', 'statement']),
    range: StatementRange.optional(),
    orderIds: z.array(z.string()),
    pdf: z
      .string()
      .regex(/^JVBERi0[A-Za-z0-9+/=]+$/)
      .optional(),
    period: z.string().optional(),
    buyer: Party.optional(),
    seller: Settings.optional(),
    received: z.number().nonnegative().optional(),
  })
  .strict()
  .refine((i) => i.kind !== 'statement' || !!i.range)
export type Invoice = z.infer<typeof Invoice>

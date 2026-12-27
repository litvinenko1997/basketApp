import { Party } from './Party'
import { Settings } from './Settings'
import { z } from 'zod'
export const Invoice = z
  .object({
    id: z.string().min(1),
    number: z.string(),
    date: z.iso.date(),
    clientId: z.string(),
    customer: z.string(),
    total: z.number().nonnegative(),
    status: z.string(),
    kind: z.enum(['order', 'return', 'summary']),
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
export type Invoice = z.infer<typeof Invoice>

import { z } from 'zod'
export const Line = z
  .object({
    category: z.string().optional(),
    productId: z.string().min(1),
    sku: z.string(),
    name: z.string(),
    unit: z.string(),
    pack: z.number().int().positive(),
    priceAtOrder: z.number().nonnegative(),
    vat: z.number().min(0).max(100),
    qty: z.number().int().positive().max(1e8),
    lineTotal: z.number().nonnegative(),
    discount: z.number().min(0).max(100),
    daily: z.boolean().optional(),
    tracked: z.boolean().optional(),
    produced: z.string().optional(),
    expires: z.string().optional(),
    shelfDays: z.number().optional(),
    sourceId: z.string().optional(),
  })
  .strict()
export type Line = z.infer<typeof Line>

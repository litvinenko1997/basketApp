import { z } from 'zod'
import { Line } from '@/types/Line'
export const Activity = z
  .object({
    at: z.iso.datetime(),
    event: z.enum(['order', 'stage']).optional(),
    orderId: z.string().optional(),
    visitDate: z.iso.date().optional(),
    deliveryDate: z.iso.date().optional(),
    postponedTo: z.iso.date().optional(),
    stage: z.string(),
    result: z.string(),
    sample: Line.optional(),
  })
  .strict()
export type Activity = z.infer<typeof Activity>

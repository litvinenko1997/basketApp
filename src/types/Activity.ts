import { z } from 'zod'
import { Line } from '@/types/Line'
export const Activity = z
  .object({ at: z.iso.datetime(), stage: z.string(), result: z.string(), sample: Line.optional() })
  .strict()
export type Activity = z.infer<typeof Activity>

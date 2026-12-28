import { z } from 'zod'
export const StatementRange = z
  .object({ from: z.iso.date(), to: z.iso.date() })
  .strict()
  .refine((v) => v.from <= v.to)
export type StatementRange = z.infer<typeof StatementRange>

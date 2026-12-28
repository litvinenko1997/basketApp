import { z } from 'zod'
export const ClientSource = z
  .object({
    file: z.string(),
    sheet: z.string(),
    row: z.number().int().positive(),
    cells: z.array(z.tuple([z.string(), z.string(), z.string()])),
  })
  .strict()
export type ClientSource = z.infer<typeof ClientSource>

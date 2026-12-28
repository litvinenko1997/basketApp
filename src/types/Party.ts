import { z } from 'zod'
export const Party = z
  .object({
    name: z.string(),
    address: z.string(),
    inn: z.string(),
    outlet: z.string(),
    phone: z.string(),
    contact: z.string().optional(),
  })
  .strict()
export type Party = z.infer<typeof Party>

import { z } from 'zod'
export const Settings = z
  .object({
    id: z.literal('profile'),
    agent: z.string(),
    position: z.string().optional(),
    address: z.string().optional(),
    phone: z.string().optional(),
    company: z.string(),
    inn: z.string(),
    details: z.string(),
  })
  .strict()
export type Settings = z.infer<typeof Settings>

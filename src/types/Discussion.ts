import { z } from 'zod'
export const Discussion = z.object({
  id: z.uuid(),
  orderId: z.string().min(1),
  clientId: z.string().min(1),
  at: z.iso.datetime(),
  kind: z.enum(['change', 'replace', 'near']),
  text: z.string().trim().min(1).max(500),
  answer: z.enum(['yes', 'no']).optional(),
})
export type Discussion = z.infer<typeof Discussion>

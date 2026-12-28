import { z } from 'zod'
export const ClientPhone = z
  .object({
    phone: z
      .string()
      .trim()
      .regex(/^[+\d ()-]{5,30}$/),
    name: z.string().trim(),
    position: z.string(),
  })
  .strict()
export type ClientPhone = z.infer<typeof ClientPhone>

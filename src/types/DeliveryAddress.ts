import { z } from 'zod'

export const DeliveryAddress = z
  .object({
    id: z.string().min(1),
    label: z.string().trim().min(1),
    address: z.string().trim().min(1),
    gps: z.string().trim().default(''),
  })
  .strict()

export type DeliveryAddress = z.infer<typeof DeliveryAddress>

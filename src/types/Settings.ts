import { z } from 'zod'
export const Settings = z
  .object({
    id: z.literal('profile'),
    agent: z.string(),
    monthlyGoal: z.number().min(0).max(1e12).optional(),
    inactivityDays: z.number().int().min(1).max(3650).optional(),
    deductReturns: z.boolean().optional(),
    commission: z.number().min(0).max(100).optional(),
    minimumOrder: z.number().nonnegative().optional(),
    mapProvider: z.enum(['google', 'yandex']).optional(),
    position: z.string().optional(),
    address: z.string().optional(),
    phone: z.string().optional(),
    company: z.string(),
    inn: z.string(),
    details: z.string(),
  })
  .strict()
export type Settings = z.infer<typeof Settings>

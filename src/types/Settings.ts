import { z } from 'zod'
export const InvoiceShareTarget = z.enum(['share', 'telegram', 'whatsapp', 'max'])
export type InvoiceShareTarget = z.infer<typeof InvoiceShareTarget>
export const invoiceShareTargets = InvoiceShareTarget.options
export const DeliveryDays = z
  .array(z.number().int().min(0).max(6))
  .min(1)
  .max(7)
  .refine((days) => new Set(days).size === days.length)

export const Settings = z
  .object({
    id: z.literal('profile'),
    invoiceShareTarget: InvoiceShareTarget.optional(),
    agent: z.string(),
    trips: z
      .record(
        z.iso.date(),
        z.object({
          loaded: z.record(z.string(), z.number().nonnegative()),
          expenses: z.array(
            z.object({
              id: z.string(),
              label: z.string(),
              amount: z.number().positive(),
              clientId: z.string().optional(),
            }),
          ),
          closed: z.object({ time: z.string(), report: z.string() }).optional(),
        }),
      )
      .optional(),
    monthlyGoal: z.number().min(0).max(1e12).optional(),
    inactivityDays: z.number().int().min(1).max(3650).optional(),
    productInactivityDays: z.number().int().min(1).max(3650).optional(),
    deliveryDays: DeliveryDays.optional(),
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

import { z } from 'zod'
import { Line } from '@/types/Line'
import { Party } from '@/types/Party'
import { Settings } from '@/types/Settings'
import { Photo } from '@/types/Photo'
import { ReturnResolution } from './ReturnResolution'
export const ReturnRecord = z
  .object({
    id: z.string().min(1),
    number: z.string(),
    clientId: z.string(),
    buyer: Party,
    seller: Settings,
    date: z.iso.date(),
    orderId: z.string().optional(),
    deliveryMode: z.enum(['nextOrder', 'standalone', 'delivered']).optional(),
    deliveryDate: z.iso.date().optional(),
    deliveredOn: z.iso.date().optional(),
    settlementOrderId: z.string().optional(),
    attachAfterCreatedAt: z.iso.datetime().optional(),
    lines: z.array(Line).nonempty(),
    total: z.number().nonnegative(),
    resolution: ReturnResolution.optional(),
    credit: z.number().nonnegative().optional(),
    discountRate: z.number().min(0).max(100).optional(),
    replacements: z.array(Line).optional(),
    restock: z.boolean().optional(),
    reason: z.string().trim().min(1),
    comment: z.string(),
    photo: Photo,
  })
  .strict()
export type ReturnRecord = z.infer<typeof ReturnRecord>

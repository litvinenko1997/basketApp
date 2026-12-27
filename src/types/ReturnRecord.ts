import { z } from 'zod'
import { Line } from '@/types/Line'
import { Party } from '@/types/Party'
import { Settings } from '@/types/Settings'
import { Photo } from '@/types/Photo'
export const ReturnRecord = z
  .object({
    id: z.string().min(1),
    number: z.string(),
    clientId: z.string(),
    buyer: Party,
    seller: Settings,
    date: z.iso.date(),
    orderId: z.string().optional(),
    lines: z.array(Line).nonempty(),
    total: z.number().nonnegative(),
    resolution: z.enum(['Скидка', 'Обмен', 'Возврат денег']).optional(),
    credit: z.number().nonnegative().optional(),
    replacements: z.array(Line).optional(),
    restock: z.boolean().optional(),
    reason: z.string().trim().min(1),
    comment: z.string(),
    photo: Photo,
  })
  .strict()
export type ReturnRecord = z.infer<typeof ReturnRecord>

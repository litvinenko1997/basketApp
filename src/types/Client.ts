import { Activity } from './Activity'
import { PaymentTerm } from './PaymentTerm'
import { z } from 'zod'
import { Photo } from '@/types/Photo'
export const Client = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1),
    localityType: z.string().min(1),
    locality: z.string().trim().min(1),
    street: z.string().trim().min(1),
    house: z.string().trim().min(1),
    address: z.string().trim().min(1),
    contact: z.string().trim().min(1),
    phone: z.string().regex(/^[+\d ()-]{5,30}$/),
    outlet: z.string().trim().min(1),
    kind: z.string().min(1),
    district: z.string(),
    term: PaymentTerm.optional(),
    days: z.number().int().min(0).max(365),
    schedule: z.string().trim().min(1),
    gps: z.string(),
    photo: Photo,
    inn: z.string(),
    notes: z.string(),
    stage: z.string().default('Работает'),
    nextAction: z.string().default(''),
    nextDate: z.union([z.literal(''), z.iso.date()]).default(''),
    nextTime: z.string().default(''),
    activities: z.array(Activity).default([]),
    created: z.iso.date(),
    minimumOrder: z.number().nonnegative().optional(),
  })
  .strict()
export type Client = z.infer<typeof Client>

import { z } from 'zod'
import { Photo } from '@/types/Photo'
export const Product = z
  .object({
    id: z.string().min(1),
    sku: z.string().trim().default(''),
    name: z.string().trim().min(1),
    category: z.string().trim().min(1),
    unit: z.string().trim().min(1),
    price: z.number().nonnegative().max(1e9),
    vat: z.number().min(0).max(100),
    pack: z.number().int().positive().max(1e6),
    stockMode: z.enum(['tracked', 'free', 'daily']).default('tracked'),
    stock: z.number().nonnegative(),
    active: z.boolean(),
    exchange: z.boolean().optional(),
    photo: Photo,
    barcode: z.string().default(''),
    manufacturer: z.string().default(''),
    description: z.string().default(''),
    produced: z.union([z.literal(''), z.iso.date()]).default(''),
    expires: z.union([z.literal(''), z.iso.date()]).default(''),
    shelfDays: z.number().int().nonnegative().max(36500).default(0),
    minimum: z.number().nonnegative().default(0),
  })
  .strict()
export type Product = z.infer<typeof Product>

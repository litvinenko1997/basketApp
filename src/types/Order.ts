import { Photo } from './Photo'
import { CreditTransfer } from './CreditTransfer'
import { PaymentChange } from './PaymentChange'
import { PaymentTerm } from './PaymentTerm'
import { z } from 'zod'
import { Line } from '@/types/Line'
import { Party } from '@/types/Party'
import { Settings } from '@/types/Settings'
import { Status } from '@/types/Status'
export const Order = z
  .object({
    id: z.string().min(1),
    note: z.string().max(500).optional(),
    proof: Photo.optional(),
    invoiceRestored: z.boolean().optional(),
    invoiceDeleted: z.boolean().optional(),
    number: z.string().min(1),
    created: z.string(),
    createdOn: z.iso.date().optional(),
    shippedOn: z.iso.date().nullable().optional(),
    date: z.iso.date(),
    clientId: z.string(),
    buyer: Party,
    seller: Settings,
    status: Status,
    lines: z.array(Line).nonempty(),
    discount: z.number().min(0).max(100),
    term: PaymentTerm.optional(),
    days: z.number().int().min(0).max(365),
    total: z.number().nonnegative(),
    refunded: z.number().nonnegative().optional(),
    adjustment: z.number().nonnegative().optional(),
    returnCredit: z.number().nonnegative().optional(),
    paid: z.number().nonnegative(),
    transfers: z.array(CreditTransfer).optional(),
    includedReturnIds: z.array(z.string().min(1)).optional(),
    paymentChanges: z.array(PaymentChange).optional(),
    courier: z
      .object({
        gps: z.string().min(1),
        updatedAt: z.iso.datetime(),
      })
      .strict()
      .optional(),
    repeat: z
      .object({
        seriesId: z.string().min(1),
        step: z.number().int().min(1).max(365),
        until: z.iso.date(),
        weekdays: z.boolean(),
      })
      .strict()
      .optional(),
    cancellationReason: z.string().trim().max(500).optional(),
    comment: z.string(),
  })
  .strict()
export type Order = z.infer<typeof Order>

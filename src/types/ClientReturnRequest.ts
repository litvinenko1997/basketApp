import { z } from 'zod'
import { ClientOrderItem } from './ClientOrderRequest'
import { ReturnResolution } from './ReturnResolution'

export const ClientReturnRequest = z
  .object({
    id: z.uuid(),
    clientId: z.string().min(1),
    orderId: z.string().min(1),
    createdAt: z.iso.datetime(),
    items: z.array(ClientOrderItem).nonempty().max(200),
    reason: z.string().trim().min(1).max(500),
    resolution: ReturnResolution,
    comment: z.string().max(5000),
  })
  .strict()
  .refine(
    (request) => new Set(request.items.map((item) => item.productId)).size === request.items.length,
    'В заявке повторяются товары',
  )

export const ClientReturnSubmission = z
  .object({
    clientId: z.string().min(1),
    sessionId: z.string().min(1),
    orderId: z.string().min(1),
    items: z.array(ClientOrderItem).nonempty().max(200),
    reason: z.string().trim().min(1).max(500),
    resolution: ReturnResolution,
    comment: z.string().max(5000).default(''),
  })
  .strict()
  .refine(
    (request) => new Set(request.items.map((item) => item.productId)).size === request.items.length,
    'В заявке повторяются товары',
  )

export const ClientReturnRequestDatabase = z
  .object({ requests: z.array(ClientReturnRequest) })
  .strict()

export type ClientReturnRequest = z.infer<typeof ClientReturnRequest>
export type ClientReturnSubmission = z.infer<typeof ClientReturnSubmission>

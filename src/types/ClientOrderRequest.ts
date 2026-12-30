import { z } from 'zod'

export const ClientOrderItem = z
  .object({
    productId: z.string().min(1),
    qty: z.number().int().positive().max(1e8),
  })
  .strict()

export const ClientOrderSubmission = z
  .object({
    clientId: z.string().min(1),
    sessionId: z.string().min(1),
    items: z.array(ClientOrderItem).nonempty().max(200),
    deliveryAddressId: z.string().optional(),
    deliveryAddress: z.string().trim().max(500).optional(),
    deliveryDate: z.iso.date().optional(),
  })
  .strict()
  .refine(
    (submission) =>
      new Set(submission.items.map((item) => item.productId)).size === submission.items.length,
    'В заявке повторяются товары',
  )

export const ClientOrderEditSubmission = z
  .object({
    clientId: z.string().min(1),
    sessionId: z.string().min(1),
    requestId: z.uuid(),
    items: z.array(ClientOrderItem).nonempty().max(200),
    deliveryAddressId: z.string().optional(),
    deliveryAddress: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine(
    (submission) =>
      new Set(submission.items.map((item) => item.productId)).size === submission.items.length,
    'В заявке повторяются товары',
  )

export const ClientOrderRequest = z
  .object({
    id: z.uuid(),
    clientId: z.string().min(1),
    createdAt: z.iso.datetime(),
    deliveryDate: z.iso.date(),
    items: z.array(ClientOrderItem).nonempty().max(200),
    deliveryAddressId: z.string().optional(),
    deliveryAddress: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine(
    (request) => new Set(request.items.map((item) => item.productId)).size === request.items.length,
    'В заявке повторяются товары',
  )

export const ClientOrderRequestDatabase = z
  .object({ requests: z.array(ClientOrderRequest) })
  .strict()

export type ClientOrderItem = z.infer<typeof ClientOrderItem>
export type ClientOrderRequest = z.infer<typeof ClientOrderRequest>

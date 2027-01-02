import { Discussion } from './Discussion'
import { z } from 'zod'
import { Client, ClientPortalProfile } from './Client'
import { Order } from './Order'
import { ReturnRecord } from './ReturnRecord'
import { ClientAccount } from './UserAccount'
import { Product } from './Product'
import { ClientOrderRequest } from './ClientOrderRequest'
import { ClientReturnRequest } from './ClientReturnRequest'
import { DeliveryDays } from './Settings'

export const ClientDatabase = z
  .object({
    clientId: z.string().min(1),
    publication: z.string().optional(),
    creditBlocked: z.boolean().optional(),
    account: ClientAccount.optional(),
    client: Client.optional(),
    adminPhone: z.string().optional(),
    minimumOrder: z.number().nonnegative().optional(),
    deliveryDays: DeliveryDays.optional(),
    products: z.array(Product).default([]),
    orders: z.array(Order),
    returns: z.array(ReturnRecord),
  })
  .strict()
  .refine(
    (database) =>
      (!database.account || database.account.clientId === database.clientId) &&
      (!database.client || database.client.id === database.clientId) &&
      database.orders.every((order) => order.clientId === database.clientId) &&
      database.returns.every((record) => record.clientId === database.clientId),
    'В базе клиента обнаружены чужие записи',
  )
export type ClientDatabase = z.infer<typeof ClientDatabase>

export const ClientPortalData = z
  .object({
    clientId: z.string().min(1),
    client: ClientPortalProfile.optional(),
    adminPhone: z.string().optional(),
    minimumOrder: z.number().nonnegative().optional(),
    deliveryDays: DeliveryDays.optional(),
    products: z.array(Product),
    orders: z.array(Order),
    returns: z.array(ReturnRecord),
    creditBlocked: z.boolean().optional(),
    schedule: z
      .array(
        z.object({
          lastDate: z.iso.date(),
          until: z.iso.date(),
          step: z.number().int().positive(),
          weekdays: z.boolean().optional(),
        }),
      )
      .optional(),
    discussions: z.array(Discussion).optional(),
    requests: z.array(ClientOrderRequest),
    returnRequests: z.array(ClientReturnRequest).default([]),
  })
  .strict()
  .refine(
    (data) =>
      (!data.client || data.client.id === data.clientId) &&
      data.orders.every((order) => order.clientId === data.clientId) &&
      data.returns.every((record) => record.clientId === data.clientId) &&
      data.requests.every((request) => request.clientId === data.clientId) &&
      data.returnRequests.every((request) => request.clientId === data.clientId),
    'В истории клиента обнаружены чужие записи',
  )
export type ClientPortalData = z.infer<typeof ClientPortalData>

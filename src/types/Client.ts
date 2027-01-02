import { ClientPhone } from './ClientPhone'
import { Activity } from './Activity'
import { PaymentTerm } from './PaymentTerm'
import { z } from 'zod'
import { Photo } from '@/types/Photo'
import { ClientSource } from './ClientSource'
import { DeliveryAddress } from './DeliveryAddress'
import { ReturnOptions } from './ReturnResolution'
const ClientFields = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1),
    localityType: z.string().min(1),
    locality: z.string().trim(),
    street: z.string().trim(),
    house: z.string().trim(),
    address: z.string().trim(),
    contact: z.string().trim(),
    phone: z.union([z.literal(''), z.string().regex(/^[+\d ()-]{5,30}$/)]),
    source: ClientSource.optional(),
    route: z.string().optional(),
    stop: z.string().optional(),
    outlet: z.string().trim().min(1),
    kind: z.string().min(1),
    district: z.string(),
    term: PaymentTerm.optional(),
    paymentMethod: z.enum(['cash', 'transfer', 'bank']).optional(),
    days: z.number().int().min(0).max(365),
    hours: z.string().optional(),
    phones: z.array(ClientPhone).optional(),
    position: z.string().optional(),
    exchange: z.boolean().optional(),
    exchangeWindowDays: z.number().int().min(1).max(365).optional(),
    returnOptions: ReturnOptions.optional(),
    addresses: z.array(DeliveryAddress).default([]),
    visitTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .optional(),
    visitType: z.string().optional(),
    visitStart: z.iso.date().optional(),
    visitLead: z.number().int().min(0).max(1).optional(),
    weekdays: z.array(z.string()).optional(),
    visitInterval: z.number().int().min(1).max(365).optional(),
    schedule: z.string().trim().min(1),
    gps: z.string(),
    photo: Photo,
    inn: z.string(),
    notes: z.string(),
    stage: z.string().default('Работает'),
    nextAction: z.string().default(''),
    nextDate: z.union([z.literal(''), z.iso.date()]).default(''),
    nextTime: z.string().default(''),
    excludedSuggestionProductIds: z.array(z.string()).optional(),
    activities: z.array(Activity).default([]),
    created: z.iso.date(),
    personalDiscount: z.number().min(0).max(100).optional(),
    creditLimit: z.number().nonnegative().optional(),
    blockCredit: z.boolean().optional(),
    minimumOrder: z.number().nonnegative().optional(),
    portalLogin: z.string().optional(),
    portalPassword: z
      .string()
      .regex(/^\d{8,12}$/)
      .optional(),
    portalCreatedAt: z.iso.datetime().optional(),
    portalCatalogCategories: z.array(z.string().trim().min(1)).optional(),
    portalCatalogProductIds: z.array(z.string().min(1)).optional(),
  })
  .strict()

export const Client = ClientFields.refine(
  (c) => !!c.source || !!(c.locality && c.street && c.house && c.address && c.contact && c.phone),
  'Заполните адрес и контактные данные',
)
export const ClientPortalProfile = ClientFields.pick({
  id: true,
  name: true,
  outlet: true,
  address: true,
  addresses: true,
  contact: true,
  phone: true,
  kind: true,
  exchange: true,
  exchangeWindowDays: true,
  returnOptions: true,
  portalCatalogCategories: true,
  portalCatalogProductIds: true,
}).strict()
export type Client = z.infer<typeof Client>

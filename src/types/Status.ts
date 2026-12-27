import { z } from 'zod'
export const Status = z.enum([
  'Черновик',
  'Подтверждён',
  'Отгружен',
  'Оплачен',
  'Частично оплачен',
  'Отменён',
])
export type Status = z.infer<typeof Status>

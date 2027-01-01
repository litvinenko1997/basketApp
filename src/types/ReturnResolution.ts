import { z } from 'zod'

export const ReturnResolution = z.enum(['Обмен', 'Возврат денег', 'Скидка'])
export type ReturnResolution = z.infer<typeof ReturnResolution>

export const ReturnOptions = z
  .array(ReturnResolution)
  .max(ReturnResolution.options.length)
  .refine((options) => new Set(options).size === options.length)

export const DEFAULT_CLIENT_RETURN_OPTIONS: readonly ReturnResolution[] = ['Обмен']

import { z } from 'zod'
export const SyncLog = z
  .object({
    id: z.string(),
    time: z.iso.datetime(),
    action: z.string(),
    ok: z.boolean(),
    message: z.string(),
  })
  .strict()
export type SyncLog = z.infer<typeof SyncLog>

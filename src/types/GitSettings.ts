import { z } from 'zod'
export const GitSettings = z
  .object({
    owner: z.string().regex(/^[\w-]+$/),
    repo: z
      .string()
      .regex(/^[\w.-]+$/)
      .refine((v) => v !== '.' && v !== '..'),
    branch: z.string().regex(/^[\w./-]+$/),
    path: z.string().regex(/^[\w-]+(?:\/[\w-]+)*$/),
    includePdf: z.boolean(),
  })
  .strict()
export type GitSettings = z.infer<typeof GitSettings>

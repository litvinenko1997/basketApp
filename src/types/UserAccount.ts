import { z } from 'zod'

export const adminLogin = 'litvinenko_n.v@mail.ru'
export const AdminAccount = z
  .object({
    login: z.literal(adminLogin),
    role: z.literal('admin'),
  })
  .strict()
export const LoginCredentials = z
  .object({
    login: z
      .string()
      .min(1, 'Введите логин')
      .refine(
        (login) => login === adminLogin || /^[a-z]+\d{2,3}$/.test(login),
        'Неверный формат логина',
      ),
    password: z.string().min(1, 'Введите пароль').max(128, 'Пароль не должен превышать 128 символов'),
  })
  .strict()
export const ClientAccount = z
  .object({
    clientId: z.string().min(1),
    login: z.string().regex(/^[a-z]+\d{2,3}$/),
    password: z.string().regex(/^\d{8,12}$/),
    role: z.literal('user'),
    createdAt: z.iso.datetime(),
    sessionId: z.uuid().optional(),
  })
  .strict()
export const UserAccount = z.discriminatedUnion('role', [AdminAccount, ClientAccount])
export const UserDatabase = z
  .object({
    users: z.array(UserAccount),
    revokedLogins: z.array(z.string().regex(/^[a-z]+\d{2,3}$/)).optional(),
  })
  .strict()
export type ClientAccount = z.infer<typeof ClientAccount>
export type UserAccount = z.infer<typeof UserAccount>
export type UserDatabase = z.infer<typeof UserDatabase>
export type LoginCredentials = z.infer<typeof LoginCredentials>

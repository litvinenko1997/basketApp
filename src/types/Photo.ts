import { z } from 'zod'
export const Photo = z.string().regex(/^(?:data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+)?$/)

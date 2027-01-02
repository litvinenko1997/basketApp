import { createContext } from 'react'
import type { ClientReturnRequest } from '@/types/ClientReturnRequest'
export const ReturnInboxContext = createContext<{ requests: ClientReturnRequest[]; error: string }>({
  requests: [],
  error: '',
})

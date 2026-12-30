import type { Data } from '@/types/Data'
import type { MutableRefObject } from 'react'
import { importClientOrderRequests } from './importClientOrderRequests'
import { notify } from '@/shared/lib/notify'

export async function pollClientOrderInbox(
  data: Pick<Data, 'clients' | 'products' | 'settings'>,
  running: MutableRefObject<boolean>,
  lastError: MutableRefObject<string>,
) {
  if (running.current) return
  running.current = true
  try {
    await importClientOrderRequests(data)
    lastError.current = ''
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Не удалось получить заявки клиентов'
    if (lastError.current !== message) notify(message, true)
    lastError.current = message
  } finally {
    running.current = false
  }
}

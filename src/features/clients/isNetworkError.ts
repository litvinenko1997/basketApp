/** Возвращает true для сетевых ошибок — потеря соединения, таймаут и т.п. */
export function isNetworkError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  const msg = error.message.toLowerCase()
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('нет соединения')
  )
}

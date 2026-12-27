export function notify(message: string, error = false) {
  window.dispatchEvent(new CustomEvent('basket:notice', { detail: { message, error } }))
}

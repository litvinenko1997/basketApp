export function replaceRoute(hash: string) {
  const oldURL = location.href
  history.replaceState({ ...history.state, basketEntry: true }, '', hash)
  window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL, newURL: location.href }))
}

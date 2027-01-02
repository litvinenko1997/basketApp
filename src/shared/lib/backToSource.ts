import { replaceRoute } from './replaceRoute'
export function backToSource(fallback: string) {
  if (history.state?.basketFrom && history.length > 1) history.back()
  else replaceRoute(fallback)
}

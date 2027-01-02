import { replaceRoute } from './replaceRoute'
export function navigate(path: string) {
  const target = '#/' + path
  if (/^#\/(orders|catalog|clients|returns)\/(new|edit)(\/|\?|$)/.test(location.hash)) {
    if (history.state?.basketFrom === target) history.back()
    else replaceRoute(target)
  } else location.hash = target
}

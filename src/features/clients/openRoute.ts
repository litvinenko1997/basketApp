import type { Client } from '@/types/Client'
import { routeUrl } from '@/features/clients/routeUrl'
export function openRoute(client: Client, provider = 'google') {
  if (!navigator.geolocation) {
    window.location.assign(routeUrl(client, provider))
    return
  }
  const target = window.open('about:blank', '_blank')
  if (target) {
    target.opener = null
    target.document.title = 'Маршрут'
    target.document.body.textContent = 'Определяем ваше местоположение…'
  }
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const url = routeUrl(client, provider, position.coords)
      if (target && !target.closed) target.location.replace(url)
      else if (!target) window.location.assign(url)
    },
    () => {
      const url = routeUrl(client, provider)
      if (target && !target.closed) target.location.replace(url)
      else if (!target) window.location.assign(url)
    },
    { enableHighAccuracy: true, maximumAge: 60000, timeout: 6500 },
  )
}

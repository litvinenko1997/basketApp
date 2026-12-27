import type { Client } from '@/types/Client'
export function routeUrl(client: Client, provider = 'google', start?: GeolocationCoordinates) {
  const dest = client.gps ? client.gps.replace(/\s/g, '') : client.address
  const origin = start ? start.latitude + ',' + start.longitude : ''
  if (provider === 'yandex')
    return 'https://yandex.ru/maps/?rtt=auto&rtext=' + origin + '~' + encodeURIComponent(dest)
  const params = new URLSearchParams({
    api: '1',
    destination: dest,
    travelmode: 'driving',
    dir_action: 'navigate',
  })
  if (origin) params.set('origin', origin)
  return 'https://www.google.com/maps/dir/?' + params
}

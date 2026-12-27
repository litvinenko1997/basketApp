import { Client } from '@/types/Client'
import { commitContact } from './commitContact'
import { day } from '@/shared/lib/day'
export async function saveClient(form: HTMLFormElement, photo: string, previous?: Client) {
  const data = new FormData(form)
  const v = Object.fromEntries(data)
  delete v.sample
  delete v.sampleQty
  delete v.result
  const address = [
    v.localityType + ' ' + String(v.locality).trim(),
    'ул. ' + String(v.street).trim(),
    'д. ' + String(v.house).trim(),
  ].join(', ')
  const client = Client.parse({
    ...previous,
    ...v,
    id: previous?.id ?? crypto.randomUUID(),
    photo,
    created: previous?.created ?? day(),
    days: Number(v.days),
    minimumOrder: v.minimumOrder ? Number(v.minimumOrder) : undefined,
    address,
  })
  if (client.gps) {
    if (client.gps.split(',').some((s) => !s.trim()))
      throw Error('Введите широту и долготу через запятую')
    const [lat, lon, ...rest] = client.gps.split(',').map(Number)
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180 ||
      rest.length
    )
      throw Error('Введите широту и долготу через запятую')
  }
  await commitContact(client, data)
}

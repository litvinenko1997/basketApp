import type { Client } from '@/types/Client'
export type ClientKeyFields = Pick<
  Client,
  'name' | 'locality' | 'street' | 'house' | 'address' | 'phone' | 'gps' | 'source'
>
export function clientKeys(c: ClientKeyFields) {
  const name = c.name
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\d]/gu, '')
  const address = [c.locality, c.street || c.address, c.house]
    .join(' ')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/(?:^|\s)(?:улица|ул\.?|д\.|дом)\s+/gu, ' ')
    .replace(/[^\p{L}\d\/-]/gu, '')
  const phone = c.phone.replace(/\D/g, '').replace(/^8(?=\d{10}$)/, '7')
  const id = c.street || c.house ? address : phone ? address + '@' + phone : address + '@' + c.gps
  const keys = ['client:' + name + '|' + id]
  if (c.source) keys.push('row:' + JSON.stringify(c.source.cells))
  return keys
}

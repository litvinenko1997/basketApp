import type { Client } from '@/types/Client'
import { matches } from '@/shared/lib/matches'
export function matchesClient(q: string, c: Client) {
  if (!q.trim()) return true
  if (
    matches(
      q,
      c.name,
      c.address,
      c.outlet,
      c.contact,
      c.phone,
      c.inn,
      c.route || '',
      c.district,
      c.kind,
      c.stage,
      c.source?.file || '',
      ...(c.phones ?? []).flatMap((p) => [p.phone, p.name, p.position]),
    )
  )
    return true
  const digits = q.replace(/\D/g, '').replace(/^8(?=\d{10}$)/, '7')
  return (
    digits.length >= 4 &&
    [c.phone, ...(c.phones ?? []).map((p) => p.phone)].some((t) =>
      t
        .replace(/\D/g, '')
        .replace(/^8(?=\d{10}$)/, '7')
        .includes(digits),
    )
  )
}

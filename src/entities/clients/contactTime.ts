import type { Client } from '../../types/Client'
export function contactTime(
  c: Pick<Client, 'hours' | 'visitTime'>,
  date: string,
  preferred = c.visitTime || '10:00',
) {
  const day = (new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7
  const days = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']
  let known = false
  for (const line of (c.hours || '').toLowerCase().split(/[;\n]/)) {
    const m = line
      .trim()
      .match(
        /^(?:(ежедневно|пн|вт|ср|чт|пт|сб|вс)(?:\s*[-–—]\s*(пн|вт|ср|чт|пт|сб|вс))?\s*:?\s*)?(\d{1,2})(?::([0-5]\d))?\s*[-–—]\s*(\d{1,2})(?::([0-5]\d))?$/,
      )
    if (!m) continue
    const start = Number(m[3]) * 60 + Number(m[4] || 0),
      end = Number(m[5]) * 60 + Number(m[6] || 0)
    if (start >= 1440 || end > 1440) continue
    known = true
    const a = days.indexOf(m[1]),
      b = days.indexOf(m[2] || m[1])
    if (a >= 0 && (a <= b ? day < a || day > b : day < a && day > b)) continue
    const t = Number(preferred.slice(0, 2)) * 60 + Number(preferred.slice(3))
    const at = end <= start ? (t >= start || t < end ? t : start) : Math.max(start, Math.min(end - 1, t))
    return String(Math.floor(at / 60)).padStart(2, '0') + ':' + String(at % 60).padStart(2, '0')
  }
  return known ? '' : preferred
}

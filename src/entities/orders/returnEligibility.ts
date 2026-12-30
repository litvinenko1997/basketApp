import type { Line } from '@/types/Line'

export function returnEligibility(
  line: Pick<Line, 'expires' | 'produced' | 'shelfDays'>,
  shippedDate: string,
  date: string,
) {
  const startDate = line.produced || shippedDate
  let expires = line.expires
  if (!expires && line.shelfDays && startDate) {
    const expiry = new Date(startDate + 'T12:00:00')
    expiry.setDate(expiry.getDate() + line.shelfDays)
    expires = [
      String(expiry.getFullYear()).padStart(4, '0'),
      String(expiry.getMonth() + 1).padStart(2, '0'),
      String(expiry.getDate()).padStart(2, '0'),
    ].join('-')
  }
  return { eligible: !expires || expires <= date, availableDate: expires || undefined }
}

export function deliveryGpsPoint(gps?: string) {
  if (!gps) return undefined
  const [lat, lng] = gps.split(',').map((value) => Number(value.trim()))
  return Number.isFinite(lat) && Number.isFinite(lng)
    ? ([lat, lng] as [number, number])
    : undefined
}

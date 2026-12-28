export function importGps(raw: string, lat: string, lon: string, url: string) {
  let value = raw || (lat && lon ? lat.replace(',', '.') + ',' + lon.replace(',', '.') : url)
  if (!value) return ''
  try {
    value = decodeURIComponent(value)
  } catch {
    return ''
  }
  const match = value.match(
    /(?:^|~|destination=|[?&]q=|@)(-?\d{1,2}(?:\.\d+)?)[,;\s]+(-?\d{1,3}(?:\.\d+)?)(?:$|&|,)/i,
  )
  if (!match || Math.abs(Number(match[1])) > 90 || Math.abs(Number(match[2])) > 180) return ''
  return match[1] + ',' + match[2]
}

export function calendarDays(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000)
}

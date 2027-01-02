export function moscowDay(stamp: string) {
  return new Date(Date.parse(stamp) + 3 * 3600000).toISOString().slice(0, 10)
}

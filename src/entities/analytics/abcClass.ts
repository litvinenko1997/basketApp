export function abcClass(before: number, gross: number, total: number) {
  if (gross <= 0 || total <= 0) return 'Без отгрузок'
  const share = Math.round(before * 100) / Math.round(total * 100)
  return share < 0.8 ? 'A' : share < 0.95 ? 'B' : 'C'
}

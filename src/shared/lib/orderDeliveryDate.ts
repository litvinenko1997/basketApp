export function orderDeliveryDate(now = new Date()) {
  const date = new Date(now)
  date.setDate(date.getDate() + (now.getHours() < 19 ? 1 : 2))
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

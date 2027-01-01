export function canEditClientOrder(createdAt: string, deliveryDate: string, now = new Date()) {
  const created = new Date(createdAt)
  const delivery = new Date(deliveryDate + 'T00:00:00Z')
  delivery.setUTCDate(delivery.getUTCDate() - 1)
  delivery.setUTCHours(15, 0, 0, 0)
  return (
    Number.isFinite(created.getTime()) &&
    Number.isFinite(delivery.getTime()) &&
    now >= created &&
    now < delivery
  )
}

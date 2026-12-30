export function clientOrderAmount(items: { price: number; qty: number }[]) {
  const total = items.reduce(
    (amount, item) => amount + Math.round((item.price * item.qty + Number.EPSILON) * 100) / 100,
    0,
  )
  return Math.round((total + Number.EPSILON) * 100) / 100
}

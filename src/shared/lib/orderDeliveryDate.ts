export function orderDeliveryDate(now = new Date()) {
  const local = new Date(now.getTime()+3*3600000)
  local.setUTCDate(local.getUTCDate()+(local.getUTCHours()<18?1:2))
  return local.toISOString().slice(0,10)
}

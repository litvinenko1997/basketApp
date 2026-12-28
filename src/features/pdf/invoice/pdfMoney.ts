const currency = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export function pdfMoney(amount: number, unit = true) {
  return (
    (amount < 0 ? '−' : '') +
    currency.format(Math.abs(amount)).replaceAll('\u00a0', ' ') +
    (unit ? ' ₽' : '')
  )
}

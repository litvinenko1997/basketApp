export function money(value: number) {
  return (
    new Intl.NumberFormat('ru-RU', {
      maximumFractionDigits: 2,
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    })
      .format(value)
      .replaceAll('\u00a0', ' ') + ' ₽'
  )
}

export function shortDate(date: string, year = true) {
  return new Date(date + 'T12:00:00')
    .toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: year ? '2-digit' : 'short',
      year: year ? 'numeric' : undefined,
    })
    .replace(/\.$/, '')
}

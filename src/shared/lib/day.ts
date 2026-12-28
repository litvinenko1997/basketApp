export function day(offset = 0, base = new Date()) {
  const d = new Date(base)
  d.setDate(d.getDate() + offset)
  return [
    String(d.getFullYear()).padStart(4, '0'),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}

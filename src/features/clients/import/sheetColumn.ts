export function sheetColumn(ref: string) {
  let i = 0
  for (const c of ref.toUpperCase()) {
    if (c < 'A' || c > 'Z') break
    i = i * 26 + c.charCodeAt(0) - 64
  }
  return i - 1
}

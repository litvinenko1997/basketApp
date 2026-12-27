export function initials(name: string) {
  return name
    .replace(/[«»"]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
}

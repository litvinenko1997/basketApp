export function matches(search: string, ...values: string[]) {
  const haystack = values.join(' ').toLocaleLowerCase('ru').replaceAll('ё', 'е')
  return search
    .trim()
    .toLocaleLowerCase('ru')
    .replaceAll('ё', 'е')
    .split(/\s+/)
    .every((word) => haystack.includes(word))
}

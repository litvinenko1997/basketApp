export function matches(search: string, ...values: string[]) {
  return values.join(' ').toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru'))
}

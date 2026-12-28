export function rubleForm(n: number, forms: readonly [string, string, string]) {
  const unit = n % 10,
    ending = n % 100
  return forms[ending >= 11 && ending <= 14 ? 2 : unit === 1 ? 0 : unit >= 2 && unit <= 4 ? 1 : 2]
}

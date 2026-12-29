export function randomInt(max: number) {
  const range = 0x100000000
  const limit = range - (range % max)
  const values = new Uint32Array(1)
  do crypto.getRandomValues(values)
  while (values[0] >= limit)
  return values[0] % max
}

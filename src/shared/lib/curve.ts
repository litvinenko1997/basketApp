export function curve(values: number[], width: number, height: number, max: number, min = 0) {
  const list = values.length < 2 ? [values[0] ?? 0, values[0] ?? 0] : values
  const dx = width / (list.length - 1)
  const ys = list.map((v) => height - ((v - min) * height) / (max - min || 1))
  let path = 'M0 ' + ys[0]
  for (let i = 1; i < list.length; i++) {
    path +=
      ' C' +
      (i - 0.55) * dx +
      ' ' +
      ys[i - 1] +
      ', ' +
      (i - 0.45) * dx +
      ' ' +
      ys[i] +
      ', ' +
      i * dx +
      ' ' +
      ys[i]
  }
  return path
}

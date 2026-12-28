export function changePercent(value: number, prev: number) {
  return prev ? Math.round(((value - prev) * 1000) / Math.abs(prev)) / 10 : value ? null : 0
}

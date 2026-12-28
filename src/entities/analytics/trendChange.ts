export function trendChange(now: number, before: number) {
  return before === 0
    ? now === 0
      ? 0
      : null
    : Math.round(((now - before) * 1000) / Math.abs(before)) / 10
}

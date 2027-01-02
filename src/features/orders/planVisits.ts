export type LocationPoint = { latitude: number; longitude: number }
export type Stop = LocationPoint & {
  gps: string
  orders: { hours?: string; id: string; name: string; address: string; number: string }[]
}
export function planVisits(start: LocationPoint, stops: Stop[]) {
  // Great-circle distances. The driver finishes at the last stop.
  const rad = Math.PI / 180
  const distances = [start, ...stops].map((a) =>
    [start, ...stops].map((b) => {
      const h =
        Math.sin(((a.latitude - b.latitude) * rad) / 2) ** 2 +
        Math.cos(a.latitude * rad) *
          Math.cos(b.latitude * rad) *
          Math.sin(((a.longitude - b.longitude) * rad) / 2) ** 2
      return 12742 * Math.asin(Math.sqrt(Math.min(1, h)))
    }),
  )
  const remaining = new Set(stops.map((_, i) => i + 1)),
    path = [0]
  while (remaining.size) {
    const last = path[path.length - 1]
    let next = 0
    for (const i of remaining) if (!next || distances[last][i] < distances[last][next]) next = i
    path.push(next)
    remaining.delete(next)
  }
  // Open-path 2-opt, keeping the nearest first stop fixed.
  for (let pass = 0; pass < 20; pass++) {
    let changed = false
    for (let i = 2; i < path.length - 1; i++)
      for (let j = i + 1; j < path.length; j++) {
        const a = path[i - 1],
          b = path[i],
          c = path[j],
          d = path[j + 1]
        if (
          distances[a][c] + (d ? distances[b][d] : 0) + 0.001 <
          distances[a][b] + (d ? distances[c][d] : 0)
        ) {
          path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse())
          changed = true
        }
      }
    if (!changed) break
  }
  return path.slice(1).map((i) => stops[i - 1].gps)
}

import { z } from 'zod'
const key = 'basket.visitPlans.v1'
export function visitPlans(date: string, route?: string[]) {
  let plans: { date: string; route: string[] }[] = []
  try {
    plans = z
      .array(z.object({ date: z.string(), route: z.array(z.string()) }))
      .parse(JSON.parse(localStorage.getItem(key) ?? '[]'))
  } catch {
    /* Unavailable storage does not prevent route calculation. */
  }
  if (route) {
    const rest = plans.filter((p) => p.date !== date)
    localStorage.setItem(
      key,
      JSON.stringify(route.length ? [{ date, route }, ...rest.slice(0, 13)] : rest),
    )
  }
  return plans.find((p) => p.date === date)?.route ?? []
}

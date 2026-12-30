import { day } from './day'

export function canEditClientOrder(createdAt: string, now = new Date()) {
  const created = new Date(createdAt)
  return (
    Number.isFinite(created.getTime()) &&
    day(0, created) === day(0, now) &&
    now.getHours() < 18
  )
}

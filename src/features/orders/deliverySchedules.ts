export const deliverySchedules = {
  weekdays: [1, 2, 3, 4, 5],
  sixDays: [1, 2, 3, 4, 5, 6],
  everyDay: [0, 1, 2, 3, 4, 5, 6],
} as const

export type DeliverySchedule = keyof typeof deliverySchedules | 'custom'

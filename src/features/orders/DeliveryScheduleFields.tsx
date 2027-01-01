import { useState } from 'react'
import { scheduleForDays } from './scheduleForDays'
import { isDeliverySchedule } from './isDeliverySchedule'
import type { DeliverySchedule } from './deliverySchedules'
export function DeliveryScheduleFields({ days }: { days: readonly number[] }) {
  const [schedule, setSchedule] = useState<DeliverySchedule>(() => scheduleForDays(days))
  const [customDays, setCustomDays] = useState<number[]>([...days])
  const options = [
    { value: 1, label: 'Понедельник' },
    { value: 2, label: 'Вторник' },
    { value: 3, label: 'Среда' },
    { value: 4, label: 'Четверг' },
    { value: 5, label: 'Пятница' },
    { value: 6, label: 'Суббота' },
    { value: 0, label: 'Воскресенье' },
  ]

  return (
    <>
      <label className="wide">
        График доставки
        <select
          name="deliverySchedule"
          value={schedule}
          onChange={(event) => {
            if (isDeliverySchedule(event.target.value)) setSchedule(event.target.value)
          }}
        >
          <option value="weekdays">Понедельник–пятница · 5/2</option>
          <option value="sixDays">Понедельник–суббота · 6/1</option>
          <option value="everyDay">Каждый день · 7/0</option>
          <option value="custom">Настроить дни вручную</option>
        </select>
      </label>
      {schedule === 'custom' ? (
        <div className="stack wide">
          <b>Дни доставки</b>
          <div className="row wrap">
            {options.map((option) => (
              <label className="check" key={option.value}>
                <input
                  type="checkbox"
                  name="deliveryDays"
                  value={option.value}
                  checked={customDays.includes(option.value)}
                  onChange={(event) =>
                    setCustomDays((current) =>
                      event.target.checked
                        ? [...current, option.value]
                        : current.filter((day) => day !== option.value),
                    )
                  }
                />
                {option.label}
              </label>
            ))}
          </div>
        </div>
      ) : (
        <small className="wide">Клиентам будет доступна доставка только в выбранные рабочие дни.</small>
      )}
    </>
  )
}

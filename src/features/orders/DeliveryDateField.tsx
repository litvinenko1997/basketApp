import { CalendarDays } from 'lucide-react'
import { shortDate } from '@/shared/lib/shortDate'

export function DeliveryDateField({
  value,
  disabled,
  change,
}: {
  value: string
  disabled: boolean
  change: (value: string) => void
}) {
  return (
    <label className="orderDeliveryDate">
      Плановая дата доставки *
      <span className="orderDeliveryDateControl">
        <CalendarDays aria-hidden="true" />
        <span>{value ? shortDate(value) : 'Выберите дату'}</span>
        <input
          disabled={disabled}
          aria-label="Дата заявки"
          type="date"
          required
          value={value}
          onChange={(event) => change(event.target.value)}
        />
      </span>
    </label>
  )
}

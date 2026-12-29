import { Repeat } from 'lucide-react'
import { deliveryDates } from './deliveryDates'
import { shortDate } from '@/shared/lib/shortDate'
import { shiftDate } from '@/shared/lib/shiftDate'

const intervals = [1, 2, 3, 7]

export function RepeatFields({
  start,
  end,
  until,
  step,
  interval,
  weekdays,
  work,
}: {
  start: string
  end: string
  until: (s: string) => void
  step: number
  interval: (n: number) => void
  weekdays: boolean
  work: (b: boolean) => void
}) {
  const dates = deliveryDates(start, end, step, weekdays)
  const customInterval = !intervals.includes(step)
  return (
    <>
      <label className={'repeatToggle' + (end ? ' active' : '')}>
        <input
          type="checkbox"
          aria-label="Повторить на другие даты"
          checked={!!end}
          disabled={!start}
          onChange={(event) => until(event.target.checked ? shiftDate(start, 1) : '')}
        />
        <Repeat aria-hidden="true" />
        <span>Повтор</span>
      </label>
      {end && (
        <div className="orderRepeatPanel">
          <div className="orderRepeatControls">
            <label>
              Интервал доставки
              <select
                value={customInterval ? 'custom' : String(step)}
                onChange={(event) => {
                  const nextInterval =
                    event.target.value === 'custom' ? Math.max(4, step) : Number(event.target.value)
                  interval(nextInterval)
                  if (end < shiftDate(start, nextInterval)) until(shiftDate(start, nextInterval))
                }}
              >
                <option value="1">Каждый день</option>
                <option value="2">Через день · каждые 2 дня</option>
                <option value="3">Через 2 дня · каждые 3 дня</option>
                <option value="7">Раз в неделю</option>
                <option value="custom">Другой интервал</option>
              </select>
            </label>
            {customInterval && (
              <label>
                Интервал, дней
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={step}
                  required
                  onChange={(event) => {
                    const nextInterval = Number(event.target.value)
                    interval(nextInterval)
                    if (end < shiftDate(start, nextInterval)) until(shiftDate(start, nextInterval))
                  }}
                />
              </label>
            )}
            <label>
              До даты включительно
              <input
                type="date"
                min={shiftDate(start, 1)}
                max={shiftDate(start, 365)}
                value={end}
                required
                onChange={(event) => until(event.target.value)}
              />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" checked={weekdays} onChange={(event) => work(event.target.checked)} />
            Не создавать заявки в выходные
          </label>
          <small>
            Заявок в серии: {dates.length}
            {dates.length ? ' · ' : '.'}
            {dates
              .slice(0, 8)
              .map((date) => shortDate(date, false))
              .join(', ')}
            {dates.length > 8 ? ' … ' + shortDate(dates.at(-1)!) : ''}
            {dates.length > 0 && '. У каждой будет своя накладная. Остатки проверяются на весь период.'}
          </small>
        </div>
      )}
    </>
  )
}

import { deliveryDates } from './deliveryDates'
import { shortDate } from '@/shared/lib/shortDate'
import { shiftDate } from '@/shared/lib/shiftDate'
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
  return (
    <div className="wide stack repeatBox">
      <label className="check">
        <input
          type="checkbox"
          checked={!!end}
          disabled={!start}
          onChange={(e) => until(e.target.checked ? shiftDate(start, 1) : '')}
        />
        Повторить на другие даты
      </label>
      {end && (
        <>
          <div className="fields">
            <label>
              По дату включительно
              <input
                type="date"
                min={shiftDate(start, 1)}
                max={shiftDate(start, 365)}
                value={end}
                required
                onChange={(e) => until(e.target.value)}
              />
            </label>
            <label>
              Интервал в днях
              <input
                type="number"
                min={1}
                max={365}
                value={step || ''}
                required
                onChange={(e) => interval(Number(e.target.value))}
              />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" checked={weekdays} onChange={(e) => work(e.target.checked)} />
            Пропускать выходные в повторах
          </label>
          <small>
            Заявок · {dates.length}.{' '}
            {dates
              .slice(0, 8)
              .map((d) => shortDate(d, false))
              .join(', ')}
            {dates.length > 8 ? ' … ' + shortDate(dates.at(-1)!) : ''}. У каждой будет своя накладная.
            Резерв склада проверяется сразу на весь период.
          </small>
        </>
      )}
    </div>
  )
}

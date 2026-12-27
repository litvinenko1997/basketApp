import type { Period } from '@/types/Period'
import { makePeriod } from '@/shared/lib/makePeriod'
import { useData } from '@/shared/db/useData'
import { CalendarDays } from 'lucide-react'
export function PeriodPicker({
  value,
  change,
  all = false,
}: {
  value: Period
  change: (value: Period) => void
  all?: boolean
}) {
  const { today } = useData()
  const modes = [...(all ? ['Всё время'] : []), 'Сегодня', '7 дней', '30 дней', 'Месяц', 'Период']
  return (
    <div className="range">
      <select
        className="periodSelect"
        aria-label="Период отчёта"
        value={value.mode}
        onChange={(e) => change(makePeriod(e.target.value, today))}
      >
        {modes.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
      <div className="seg">
        {modes.map((m) => (
          <button
            key={m}
            className={value.mode === m ? 'active' : ''}
            onClick={() => change(makePeriod(m, today))}
          >
            {m === 'Период' && <CalendarDays />}
            {m}
          </button>
        ))}
      </div>
      {value.mode === 'Период' && (
        <div className="row">
          <input
            aria-label="С"
            type="date"
            value={value.from}
            max={value.to}
            onChange={(e) =>
              e.target.value &&
              change({
                ...value,
                from: e.target.value,
                to: e.target.value > value.to ? e.target.value : value.to,
              })
            }
          />
          —
          <input
            aria-label="По"
            type="date"
            min={value.from}
            value={value.to}
            onChange={(e) =>
              e.target.value &&
              change({
                ...value,
                to: e.target.value,
                from: e.target.value < value.from ? e.target.value : value.from,
              })
            }
          />
        </div>
      )}
    </div>
  )
}

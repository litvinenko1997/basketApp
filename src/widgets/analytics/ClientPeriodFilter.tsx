import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import type { Period } from '@/types/Period'
import { makePeriod } from '@/shared/lib/makePeriod'

export function ClientPeriodFilter({
  period,
  today,
  change,
}: {
  period: Period
  today: string
  change: (period: Period) => void
}) {
  const [open, toggle] = useState(false)
  return (
    <div className="clientPeriodFilter">
      <button
        type="button"
        className="icon"
        aria-label="Фильтр периода"
        aria-expanded={open}
        title="Период отчёта"
        onClick={() => toggle(!open)}
      >
        <CalendarDays />
      </button>
      {open && (
        <div className="clientPeriodPopover">
          <label>
            Период отчёта
            <select
              aria-label="Период отчёта"
              value={period.mode}
              onChange={(event) => {
                const mode = event.target.value
                change(makePeriod(mode, today))
                if (mode !== 'Период') toggle(false)
              }}
            >
              {['Всё время', 'Сегодня', '7 дней', '30 дней', 'Месяц', 'Период'].map((mode) => (
                <option key={mode}>{mode}</option>
              ))}
            </select>
          </label>
          {period.mode === 'Период' && (
            <div className="clientPeriodDates">
              <label>
                С
                <input
                  type="date"
                  aria-label="С"
                  value={period.from}
                  max={period.to}
                  onChange={(event) => {
                    const from = event.target.value
                    if (from) change({ ...period, from, to: from <= period.to ? period.to : from })
                  }}
                />
              </label>
              <label>
                По
                <input
                  type="date"
                  aria-label="По"
                  value={period.to}
                  min={period.from}
                  onChange={(event) => {
                    const to = event.target.value
                    if (to) change({ ...period, from: period.from <= to ? period.from : to, to })
                  }}
                />
              </label>
            </div>
          )}
          <button type="button" className="tint clientPeriodDone" onClick={() => toggle(false)}>
            Готово
          </button>
        </div>
      )}
    </div>
  )
}

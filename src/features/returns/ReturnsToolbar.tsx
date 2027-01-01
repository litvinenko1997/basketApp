import { Plus } from 'lucide-react'
import { makePeriod } from '@/shared/lib/makePeriod'
import { Search } from '@/shared/ui/Search'
import type { Period } from '@/types/Period'

type ReturnsToolbarProps = {
  query: string
  onQueryChange: (value: string) => void
  resolution: string
  onResolutionChange: (value: string) => void
  period: Period
  today: string
  onPeriodChange: (period: Period) => void
  addLabel: string
  onAdd?: () => void
  addHref?: string
  clientFilter?: {
    value: string
    onChange: (value: string) => void
    options: { id: string; label: string }[]
  }
}

export function ReturnsToolbar({
  query,
  onQueryChange,
  resolution,
  onResolutionChange,
  period,
  today,
  onPeriodChange,
  addLabel,
  onAdd,
  addHref,
  clientFilter,
}: ReturnsToolbarProps) {
  const addControl = (
    <>
      <Plus />
      <span>{addLabel}</span>
    </>
  )
  return (
    <>
      <div className="row wrap toolbar slimTools">
        <Search value={query} change={onQueryChange} placeholder="Поиск" />
        {clientFilter && (
          <select
            className="auto"
            aria-label="Клиент возврата"
            value={clientFilter.value}
            onChange={(event) => clientFilter.onChange(event.target.value)}
          >
            <option value="">Все клиенты</option>
            {clientFilter.options.map((client) => (
              <option key={client.id} value={client.id}>
                {client.label}
              </option>
            ))}
          </select>
        )}
        <select
          className="auto"
          aria-label="Решение по возврату"
          value={resolution}
          onChange={(event) => onResolutionChange(event.target.value)}
        >
          <option value="">Все решения</option>
          {['Обмен', 'Скидка', 'Возврат денег'].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        <select
          className="auto returnsPeriodFilter"
          aria-label="Период возвратов"
          value={period.mode}
          onChange={(event) => onPeriodChange(makePeriod(event.target.value, today))}
        >
          {['Всё время', 'Сегодня', '7 дней', '30 дней', 'Месяц', 'Период'].map((mode) => (
            <option key={mode}>{mode}</option>
          ))}
        </select>
        {addHref ? (
          <a className="btn primary shortAction" href={addHref} title={addLabel} aria-label={addLabel}>
            {addControl}
          </a>
        ) : (
          <button
            className="btn primary shortAction"
            type="button"
            title={addLabel}
            aria-label={addLabel}
            onClick={onAdd}
          >
            {addControl}
          </button>
        )}
      </div>
      {period.mode === 'Период' && (
        <div className="row returnsDateRange">
          <label>
            С
            <input
              type="date"
              aria-label="С"
              value={period.from}
              max={period.to}
              onChange={(event) =>
                event.target.value &&
                onPeriodChange({
                  ...period,
                  from: event.target.value,
                  to: event.target.value > period.to ? event.target.value : period.to,
                })
              }
            />
          </label>
          <label>
            По
            <input
              type="date"
              aria-label="По"
              value={period.to}
              min={period.from}
              onChange={(event) =>
                event.target.value &&
                onPeriodChange({
                  ...period,
                  to: event.target.value,
                  from: event.target.value < period.from ? event.target.value : period.from,
                })
              }
            />
          </label>
        </div>
      )}
    </>
  )
}

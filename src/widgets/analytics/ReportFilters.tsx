import type { AnalyticsFilters } from '@/types/AnalyticsFilters'
import type { Client } from '@/types/Client'
import { SelectFilter } from '@/shared/ui/SelectFilter'
import { emptyFilters } from '@/entities/analytics/emptyFilters'
import { SlidersHorizontal, X } from 'lucide-react'
export function ReportFilters({
  clients,
  filters,
  change,
}: {
  clients: Client[]
  filters: AnalyticsFilters
  change: (f: AnalyticsFilters) => void
}) {
  const count = Object.values(filters).filter(Boolean).length
  return (
    <details className="scopeFilters">
      <summary>
        <SlidersHorizontal size={15} />
        Фильтры{count > 0 ? ' · ' + count : ''}
      </summary>
      <div className="scopeGrid">
        <select
          aria-label="Все клиенты"
          value={filters.clientId}
          onChange={(e) => change({ ...filters, clientId: e.target.value })}
        >
          <option value="">Все клиенты</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.address}
            </option>
          ))}
        </select>
        {(['locality', 'district', 'kind', 'route', 'stage'] as const).map((field, i) => (
          <SelectFilter
            key={field}
            label={
              [
                'Все населённые пункты',
                'Все районы',
                'Все типы точек',
                'Все рейсы',
                'Все статусы клиентов',
              ][i]
            }
            values={clients.map((c) => c[field] ?? '')}
            value={filters[field] ?? ''}
            change={(value) => change({ ...filters, [field]: value })}
          />
        ))}
        <button
          title="Сбросить фильтры"
          aria-label="Сбросить фильтры"
          className="icon"
          onClick={() => change(emptyFilters)}
        >
          <X />
        </button>
      </div>
    </details>
  )
}

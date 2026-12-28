import type { ReportStat } from '@/types/ReportStat'
export function ReportStats({ stats }: { stats: ReportStat[] }) {
  return (
    <div className="insightStats">
      {stats.map((s) => (
        <div key={s.label}>
          <small>{s.label}</small>
          <strong>{s.value}</strong>
          <div>
            {s.trend !== undefined && (
              <span className={s.trend !== null && s.trend < 0 ? 'negative' : 'positive'}>
                {s.trend === null
                  ? 'Новое'
                  : (s.trend > 0 ? '+' : '') + s.trend.toLocaleString('ru-RU') + '%'}
              </span>
            )}
            <small>{s.hint}</small>
          </div>
        </div>
      ))}
    </div>
  )
}

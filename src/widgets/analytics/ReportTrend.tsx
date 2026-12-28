import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import { useState } from 'react'
import { reportValue } from '@/entities/analytics/reportValue'
export function ReportTrend({ report: r, open }: { report: Report; open: (row: ReportRow) => void }) {
  const [metric, choose] = useState(0),
    [index, select] = useState<number>()
  const values = r.rows.map((row) => Number(row.values[metric]))
  const max = Math.max(0, ...values),
    min = Math.min(0, ...values),
    range = max - min || 1,
    base = (-min / range) * 100
  const focus = r.rows[index ?? values.findLastIndex((v) => !!v)] ?? r.rows.at(-1)
  return (
    <section className="panel trendPanel">
      <div className="row spread wrap">
        <h2>{r.title}</h2>
        <select
          aria-label="Показатель графика"
          className="auto"
          value={metric}
          onChange={(e) => {
            choose(Number(e.target.value))
            select(undefined)
          }}
        >
          {r.trend?.map((i) => (
            <option key={i} value={i}>
              {r.columns[i][0]}
            </option>
          ))}
        </select>
      </div>
      <div className="trendReadout">
        {focus && (
          <>
            <span>{focus.title}</span>
            <b>{reportValue(focus.values[metric], r.columns[metric])}</b>
          </>
        )}
      </div>
      <div className="insightGraph">
        <i style={{ bottom: base + '%' }} />
        {r.rows.map((row, i) => {
          const v = values[i],
            label = row.title + ' · ' + reportValue(v, r.columns[metric])
          return (
            <button
              key={row.id}
              className="link"
              aria-label={label}
              title={label}
              onFocus={() => select(i)}
              onPointerEnter={() => select(i)}
              onClick={() => open(row)}
            >
              <span
                className={v < 0 ? 'minus' : v ? '' : 'zero'}
                style={{
                  height: (Math.abs(v) / range) * 100 + '%',
                  bottom: base + (Math.min(v, 0) / range) * 100 + '%',
                }}
              />
            </button>
          )
        })}
      </div>
      <div className="row spread">
        <small>{r.rows[0]?.title}</small>
        {r.rows.length > 1 && <small>{r.rows.at(-1)?.title}</small>}
      </div>
    </section>
  )
}

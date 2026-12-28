import { useId } from 'react'
import type { LucideIcon } from 'lucide-react'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { changePercent } from '@/entities/metrics/changePercent'
import { curve } from '@/shared/lib/curve'
export function Metric({
  name,
  value,
  current,
  prev,
  icon: Icon,
  values,
  color,
  note,
  open,
}: {
  name: string
  value: string
  current: number
  prev: number
  icon: LucideIcon
  values: number[]
  color: string
  note?: string
  open: (s: string) => void
}) {
  const id = useId(),
    pct = changePercent(current, prev)
  const up = pct === null || pct >= 0
  const path = curve(values, 100, 30, Math.max(...values), Math.min(...values) * 0.85)
  return (
    <article className={'panel metric ' + color}>
      <button
        type="button"
        className="openMetric"
        aria-label={'Подробнее · ' + name}
        onClick={() => open(name)}
      />
      <div className="row">
        <i>
          <Icon />
        </i>
        {name}
      </div>
      <strong>{value}</strong>
      <div className="row">
        <span
          className={'delta ' + (pct !== 0 && up === (color === 'coral') ? 'down' : '')}
          title="К предыдущему периоду"
        >
          {pct === 0 ? <Minus /> : up ? <TrendingUp /> : <TrendingDown />}
          {pct === null ? 'Новые' : (pct > 0 ? '+' : '') + String(pct).replace('.', ',') + '%'}
        </span>
        {note && <small>{note}</small>}
      </div>
      <svg className="spark" viewBox="0 -3 100 40" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".22" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={path + ' V37 H0 Z'} fill={'url(#' + id + ')'} />
        <path d={path} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
      </svg>
    </article>
  )
}

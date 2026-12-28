import type { ReportState } from '@/types/ReportState'
import { useReportHistory } from '@/features/analytics/useReportHistory'
import type { AnalyticsTab } from '@/types/AnalyticsTab'
import type { AnalyticsFilters } from '@/types/AnalyticsFilters'
import type { Period } from '@/types/Period'
import type { ReportRow } from '@/types/ReportRow'
import { useMemo, useState } from 'react'
import { useData } from '@/shared/db/useData'
import { emptyFilters } from '@/entities/analytics/emptyFilters'
import { analyticsScope } from '@/entities/analytics/analyticsScope'
import { buildReport } from '@/entities/analytics/buildReport'
import { reportPeriod } from '@/entities/analytics/reportPeriod'
import { reportViews } from '@/entities/analytics/reportViews'
import { makePeriod } from '@/shared/lib/makePeriod'
import { shortDate } from '@/shared/lib/shortDate'
import { ReportStats } from '@/widgets/analytics/ReportStats'
import { ReportFilters } from '@/widgets/analytics/ReportFilters'
import { ReportTable } from '@/widgets/analytics/ReportTable'
import { ReportDetails } from '@/widgets/analytics/ReportDetails'
import { ReportTrend } from '@/widgets/analytics/ReportTrend'
import {
  ChartNoAxesCombined,
  UsersRound,
  Package,
  ClipboardList,
  Wallet,
  Undo2,
  Warehouse,
  CalendarCheck2,
} from 'lucide-react'
import { ShoppingBag } from 'lucide-react'
import { download } from '@/shared/lib/download'
import { task } from '@/shared/lib/task'
import { FileText } from 'lucide-react'
export function Analytics() {
  const data = useData()
  const restored: ReportState | undefined = window.history.state?.report
  const [tab, go] = useState<AnalyticsTab>(restored?.tab ?? 'Обзор'),
    [view, setView] = useState(restored?.view ?? ''),
    [filter, setPeriod] = useState<Period>(restored?.filter ?? makePeriod('Сегодня', data.today)),
    [filters, change] = useState<AnalyticsFilters>(restored?.filters ?? emptyFilters),
    [selected, select] = useState<ReportRow>()
  useReportHistory({ tab, view, filter, filters })
  const period = useMemo(() => reportPeriod(filter, data), [filter, data])
  const current = tab === 'Склад' ? emptyFilters : filters
  const scope = useMemo(() => analyticsScope(data, period, current), [data, period, current])
  const options = reportViews[tab],
    mode = view || options[0]
  const report = useMemo(() => buildReport(tab, mode, scope), [scope, tab, mode])
  const key = JSON.stringify([tab, mode, current, period])
  return (
    <div className="insights stack">
      <div className="reportSwitch" aria-label="Отчёты">
        {(Object.keys(reportViews) as AnalyticsTab[]).map((label, i) => {
          const Icon = [
            ChartNoAxesCombined,
            ShoppingBag,
            UsersRound,
            Package,
            ClipboardList,
            Wallet,
            Undo2,
            Warehouse,
            CalendarCheck2,
          ][i]
          return (
            <button
              key={label}
              className="link"
              aria-pressed={tab === label}
              onClick={() => {
                go(label)
                setView('')
              }}
            >
              <Icon size={16} />
              {label}
            </button>
          )
        })}
      </div>
      <div className="reportControls">
        <div className="row wrap">
          <select
            className="auto"
            aria-label="Период аналитики"
            value={period.mode}
            onChange={(e) => setPeriod({ ...period, mode: e.target.value })}
          >
            {['Сегодня', '7 дней', '30 дней', 'Месяц', 'Квартал', 'Год', 'Всё время', 'Период'].map(
              (m) => (
                <option key={m}>{m}</option>
              ),
            )}
          </select>
          {options.length > 1 && (
            <select
              className="auto"
              aria-label="Вид отчёта"
              value={mode}
              onChange={(e) => setView(e.target.value)}
            >
              {options.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          )}
          {period.mode === 'Период' ? (
            <div className="customDates">
              {(['from', 'to'] as const).map((key, i) => (
                <input
                  key={key}
                  type="date"
                  aria-label={i ? 'Конец периода' : 'Начало периода'}
                  min="0001-01-01"
                  max="9999-12-31"
                  value={period[key]}
                  onChange={(e) => {
                    const v = e.target.value
                    if (!v || v.length !== 10) return
                    setPeriod({
                      ...period,
                      from: key === 'from' || period.from > v ? v : period.from,
                      to: key === 'to' || period.to < v ? v : period.to,
                    })
                  }}
                />
              ))}
            </div>
          ) : (
            <small>
              {shortDate(period.from)} – {shortDate(period.to)}
            </small>
          )}
        </div>
        {tab !== 'Склад' && <ReportFilters clients={data.clients} filters={filters} change={change} />}
      </div>
      {tab === 'Продажи' && (
        <div className="row wrap spread">
          <small>PDF за период с учётом фильтров клиентов</small>
          <button
            className="tint"
            disabled={!scope.sales.length}
            onClick={() =>
              void task(async () => {
                const { buildSalesPdf } = await import('@/features/pdf/buildSalesPdf')
                const file = await buildSalesPdf(scope)
                download(file, file.name)
              })
            }
          >
            <FileText />
            Продажи в PDF
          </button>
        </div>
      )}
      <ReportStats stats={report.stats} />
      {report.trend && <ReportTrend key={'chart' + key} report={report} open={select} />}
      <small className="reportDescription">
        {report.explanation}{' '}
        {tab === 'Обзор' &&
          scope.previous &&
          'Сравнение с ' + shortDate(scope.previous.from) + ' – ' + shortDate(scope.previous.to) + '.'}
      </small>
      <ReportTable key={'table' + key} report={report} period={period} open={select} />
      {selected && <ReportDetails row={selected} report={report} close={() => select(undefined)} />}
    </div>
  )
}

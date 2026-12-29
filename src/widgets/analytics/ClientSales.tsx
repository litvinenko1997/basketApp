import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import type { Period } from '@/types/Period'
import type { ReportRow } from '@/types/ReportRow'
import { emptyFilters } from '@/entities/analytics/emptyFilters'
import { analyticsScope } from '@/entities/analytics/analyticsScope'
import { salesReport } from '@/entities/analytics/salesReport'
import { returnsReport } from '@/entities/analytics/returnsReport'
import { overviewReport } from '@/entities/analytics/overviewReport'
import { ReportTable } from './ReportTable'
import { ReportDetails } from './ReportDetails'
import { ReportStats } from './ReportStats'
import { ReportTrend } from './ReportTrend'
import { Sections } from '@/shared/ui/Sections'
import { db } from '@/shared/db/db'
import { task } from '@/shared/lib/task'
import { EyeOff, Undo2 } from 'lucide-react'
import { money } from '@/shared/lib/money'
import type { Report } from '@/types/Report'
import { ClientPeriodFilter } from './ClientPeriodFilter'

export function ClientSales({
  id,
  period,
  changePeriod,
}: {
  id: string
  period: Period
  changePeriod: (period: Period) => void
}) {
  const scope = analyticsScope(useData(), period, { ...emptyFilters, clientId: id })
  const [view, set] = useState('Покупки'),
    [selected, select] = useState<{ row: ReportRow; report: Report }>(),
    [showHidden, toggleHidden] = useState(false)
  const client = scope.clients.find((item) => item.id === id)
  const excluded = new Set(client?.excludedSuggestionProductIds ?? [])
  const hiddenCount = scope.products.filter(
    (product) => product.active && excluded.has(product.id),
  ).length
  const finance = overviewReport(scope)
  const purchases = salesReport(scope, 'Покупки')
  const returnShare = scope.current.gross
    ? Math.round((scope.current.returned / scope.current.gross) * 100)
    : 0
  const financeReport: Report = {
    ...finance,
    stats: [
      ...finance.stats.map((stat) =>
        stat.label.startsWith('Возвраты · ')
          ? {
              ...stat,
              hint: returnShare + '% от отгрузок · Деньгами ' + money(scope.current.cash),
            }
          : stat.label === 'Выручка'
            ? {
                ...stat,
                hint:
                  'По оплатам · ' +
                  (scope.current.gross
                    ? Math.round((scope.current.revenue / scope.current.gross) * 100)
                    : 0) +
                  '% от отгрузок',
              }
            : stat.label === 'Отгрузки'
              ? { ...stat, label: 'Заказы' }
              : stat,
      ),
      ...purchases.stats.slice(2),
    ],
  }
  const report =
    view === 'Возвраты'
      ? { ...returnsReport(scope, 'По товарам'), title: 'Возвращённые позиции' }
      : salesReport(scope, view === 'Что предложить' && showHidden ? 'Скрытые товары' : view)
  const rowAction =
    view === 'Что предложить'
      ? (item: ReportRow) => (
          <button
            type="button"
            className="icon"
            aria-label={showHidden ? 'Вернуть товар в предложения' : 'Не предлагать товар'}
            title={showHidden ? 'Вернуть в предложения' : 'Не предлагать'}
            onClick={(event) => {
              event.stopPropagation()
              const next = new Set(client?.excludedSuggestionProductIds ?? [])
              if (showHidden) next.delete(item.id)
              else next.add(item.id)
              void task(
                () =>
                  db.clients.update(id, {
                    excludedSuggestionProductIds: [...next],
                  }),
                showHidden ? 'Товар возвращён в предложения' : 'Товар скрыт из предложений',
              )
            }}
          >
            {showHidden ? <Undo2 /> : <EyeOff />}
          </button>
        )
      : undefined
  return (
    <div className="insights stack clientSales">
      <section className="clientFinanceDashboard stack">
        <div className="clientFinanceHeader">
          <h2>Финансы и динамика</h2>
          <ClientPeriodFilter period={period} today={scope.today} change={changePeriod} />
        </div>
        <ReportStats stats={financeReport.stats} />
        <ReportTrend
          key={'client-trend-' + id + period.from + period.to}
          report={financeReport}
          open={(row) => select({ row, report: financeReport })}
        />
      </section>
      <Sections
        items={['Покупки', 'Возвраты', 'Что предложить']}
        active={view}
        select={(value) => {
          set(value)
          toggleHidden(false)
        }}
      />
      {view === 'Что предложить' && (hiddenCount > 0 || showHidden) && (
        <div className="row end">
          <button
            className="tint"
            aria-label={showHidden ? 'Вернуться к предложениям' : 'Показать скрытые товары'}
            onClick={() => toggleHidden(!showHidden)}
          >
            {showHidden ? <Undo2 /> : <EyeOff />}
            {showHidden ? 'К предложениям' : 'Скрытые · ' + hiddenCount}
          </button>
        </div>
      )}
      {view !== 'Покупки' && <ReportStats stats={report.stats} />}
      {view !== 'Покупки' && <small>{report.explanation}</small>}
      <ReportTable
        key={view + showHidden + period.from + period.to}
        report={report}
        period={period}
        open={(row) => select({ row, report })}
        rowAction={rowAction}
        groupFilterLabel={view === 'Покупки' ? 'Динамика покупок' : 'Причина рекомендации'}
        groupAllLabel={view === 'Покупки' ? 'Все динамики' : 'Все причины'}
      />
      {selected && (
        <ReportDetails row={selected.row} report={selected.report} close={() => select(undefined)} />
      )}
    </div>
  )
}

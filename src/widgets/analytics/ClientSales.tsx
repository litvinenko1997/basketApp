import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import type { Period } from '@/types/Period'
import type { ReportRow } from '@/types/ReportRow'
import { emptyFilters } from '@/entities/analytics/emptyFilters'
import { analyticsScope } from '@/entities/analytics/analyticsScope'
import { salesReport } from '@/entities/analytics/salesReport'
import { ReportTable } from './ReportTable'
import { ReportDetails } from './ReportDetails'
import { ReportStats } from './ReportStats'
import { Sections } from '@/shared/ui/Sections'
export function ClientSales({ id, period }: { id: string; period: Period }) {
  const scope = analyticsScope(useData(), period, { ...emptyFilters, clientId: id })
  const [view, set] = useState('Покупки'),
    [row, select] = useState<ReportRow>()
  const report = salesReport(scope, view)
  return (
    <div className="insights stack">
      <Sections items={['Покупки', 'Что предложить']} active={view} select={set} />
      <ReportStats stats={report.stats} />
      <small>{report.explanation}</small>
      <ReportTable key={view + period.from + period.to} report={report} period={period} open={select} />
      {row && <ReportDetails row={row} report={report} close={() => select(undefined)} />}
    </div>
  )
}

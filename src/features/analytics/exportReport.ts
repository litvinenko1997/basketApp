import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import type { Period } from '@/types/Period'
import { download } from '@/shared/lib/download'
import { buildReportXlsx } from './buildReportXlsx'
export { buildReportXlsx }
export function exportReport(report: Report, rows: ReportRow[], period: Period) {
  const file = buildReportXlsx(report, rows, period)
  download(file, file.name)
}

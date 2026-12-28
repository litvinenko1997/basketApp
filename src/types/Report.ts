import type { ReportRow } from '@/types/ReportRow'
import type { ReportColumn } from '@/types/ReportColumn'
import type { ReportStat } from '@/types/ReportStat'
export interface Report {
  title: string
  explanation: string
  first: string
  columns: ReportColumn[]
  rows: ReportRow[]
  stats: ReportStat[]
  trend?: number[]
  sumColumns?: number[]
}

import type { AnalyticsTab } from '@/types/AnalyticsTab'
import type { AnalyticsFilters } from '@/types/AnalyticsFilters'
import type { Period } from '@/types/Period'
export interface ReportState {
  tab: AnalyticsTab
  view: string
  filter: Period
  filters: AnalyticsFilters
}

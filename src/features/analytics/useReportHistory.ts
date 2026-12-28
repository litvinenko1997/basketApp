import { useEffect } from 'react'
import type { ReportState } from '@/types/ReportState'
export function useReportHistory({ tab, view, filter, filters }: ReportState) {
  useEffect(() => {
    window.history.replaceState({ ...window.history.state, report: { tab, view, filter, filters } }, '')
  }, [tab, view, filter, filters])
}

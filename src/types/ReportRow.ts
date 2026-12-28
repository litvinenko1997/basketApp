import type { ReportLink } from '@/types/ReportLink'
export interface ReportRow {
  id: string
  title: string
  note: string
  values: (string | number)[]
  links: ReportLink[]
  href?: string
  group?: string
  bar?: number
}

import { strFromU8, unzipSync } from 'fflate'
import { expect, test } from 'vitest'
import { buildReportXlsx } from '@/features/analytics/exportReport'
import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import type { Period } from '@/types/Period'

test('Excel export omits row details and retains clear headers with readable widths', async () => {
  const header = 'Клиенты с отгрузкой'
  const report: Report = {
    title: 'Обзор',
    explanation: '',
    first: 'Период',
    columns: [[header, 'number']],
    rows: [],
    stats: [],
  }
  const rows: ReportRow[] = [
    { id: 'one', title: '01.01.2027', note: 'hidden details', values: [2], links: [] },
  ]
  const period: Period = { from: '2027-01-01', to: '2027-01-01', mode: 'Период' }
  const file = buildReportXlsx(report, rows, period)
  const archive = unzipSync(new Uint8Array(await file.arrayBuffer()))
  const sheet = strFromU8(archive['xl/worksheets/sheet1.xml'])

  expect(file.name).toMatch(/\.xlsx$/)
  expect(sheet).toContain(header)
  expect(sheet).not.toContain('Подробности')
  expect(sheet).not.toContain('hidden details')
  expect(sheet).toContain(`width="${header.length + 2}"`)
  expect(sheet).toContain('<autoFilter ref="A1:B2"/>')
  expect(sheet).toContain('<c r="B2"><v>2</v></c>')
})

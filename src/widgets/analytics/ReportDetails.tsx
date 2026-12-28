import type { ReportRow } from '@/types/ReportRow'
import type { Report } from '@/types/Report'
import { Modal } from '@/shared/ui/Modal'
import { reportValue } from '@/entities/analytics/reportValue'
import { ChevronRight } from 'lucide-react'
export function ReportDetails({
  row,
  report,
  close,
}: {
  row: ReportRow
  report: Report
  close: () => void
}) {
  return (
    <Modal title={row.title} close={close}>
      <div className="reportDetail stack">
        <small>{row.note}</small>
        <dl>
          {report.columns.map((c, i) => (
            <div key={i}>
              <dt>{c[0]}</dt>
              <dd>{reportValue(row.values[i], c)}</dd>
            </div>
          ))}
        </dl>
        {row.href && (
          <a className="btn tint" href={row.href}>
            Открыть карточку <ChevronRight size={15} />
          </a>
        )}
        {row.links.length > 0 && (
          <div>
            <h3>Связанные записи · {row.links.length}</h3>
            {row.links.map((item, i) => (
              <a key={i} href={item.href} className="item">
                <span className="grow">{item.label}</span>
                <b>{item.value}</b>
                <ChevronRight size={15} />
              </a>
            ))}
          </div>
        )}
      </div>
    </Modal>
  )
}

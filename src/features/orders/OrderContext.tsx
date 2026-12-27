import type { Client } from '@/types/Client'
import { useData } from '@/shared/db/useData'
import { payments } from '@/entities/metrics/payments'
import { money } from '@/shared/lib/money'

export function OrderContext({ client }: { client: Client }) {
  const { orders, returns, today } = useData()
  const {
    debt,
    overdue: late,
    credit,
  } = payments(
    orders.filter((o) => o.clientId === client.id),
    returns,
    today,
  )
  return (
    <div className="wide inlineSummary">
      <span>{client.address}</span>
      {credit > 0 && <b>Переплата {money(credit)}</b>}
      {debt > 0 && (
        <b className={late ? 'danger' : ''}>
          Долг {money(debt)}
          {late ? ' · просрочено ' + money(late) : ''}
        </b>
      )}
    </div>
  )
}

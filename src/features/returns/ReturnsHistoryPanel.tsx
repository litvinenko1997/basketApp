import type { ReturnRecord } from '@/types/ReturnRecord'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { ReturnsList } from '@/widgets/ReturnsList'
import type { Client } from '@/types/Client'
import type { Order } from '@/types/Order'

export function ReturnsHistoryPanel({
  records,
  clients,
  orders,
  readOnly = false,
  onOpen,
}: {
  records: ReturnRecord[]
  clients: Pick<Client, 'id' | 'name' | 'address'>[]
  orders: Order[]
  readOnly?: boolean
  onOpen?: (id: string) => void
}) {
  return (
    <section className="panel stack">
      <div className="row spread">
        <h2>Акты · {records.length}</h2>
        <b>{money(sum(records.map((record) => record.total)))}</b>
      </div>
      <ReturnsList
        records={records}
        clients={clients}
        orders={orders}
        readOnly={readOnly}
        onOpen={onOpen}
      />
    </section>
  )
}

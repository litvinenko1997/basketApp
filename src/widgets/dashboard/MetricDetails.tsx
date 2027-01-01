import { useData } from '@/shared/db/useData'
import { Modal } from '@/shared/ui/Modal'
import type { Period } from '@/types/Period'
import type { metrics } from '@/entities/metrics/metrics'
import { OrdersList } from '@/widgets/OrdersList'
import { ReturnsList } from '@/widgets/ReturnsList'
import { shortDate } from '@/shared/lib/shortDate'
import { money } from '@/shared/lib/money'
import { productionRows } from '@/entities/orders/productionRows'
import { Empty } from '@/shared/ui/Empty'
import { income } from '@/entities/metrics/income'
export function MetricDetails({
  name,
  period: p,
  data: m,
  close,
}: {
  name: string
  period: Period
  data: ReturnType<typeof metrics>
  close: () => void
}) {
  const { settings, clients, orders } = useData()
  return (
    <Modal
      title={name + ' · ' + shortDate(p.from) + (p.to === p.from ? '' : ' — ' + shortDate(p.to))}
      close={close}
    >
      <div className="stack">
        {name === 'Возвраты' ? (
          <>
            <h3>Стоимость по актам · {money(m.returned)}</h3>
            <ReturnsList records={m.refunds} clients={clients} orders={orders} />
          </>
        ) : name === 'Выручка' ? (
          <>
            <div className="item">
              Выручка<b>{money(m.revenue)}</b>
            </div>
            <div className="item">
              Доход торгового<b>{money(income(m.revenue, settings.commission))}</b>
            </div>
            {m.entries.map((e, i) => (
              <a key={i} href={'#/orders/' + e.order.id} className="item">
                <div className="grow">
                  <b>{e.order.buyer.name}</b>
                  <small>
                    {shortDate(e.date)} · № {e.order.number} · {e.reason}
                  </small>
                </div>
                <b>{money(e.amount)}</b>
              </a>
            ))}
            {!m.entries.length && <Empty text="Оплат за период нет" />}
          </>
        ) : (
          <>
            <h3>
              Отгрузки · {m.count} · {money(m.gross)}
            </h3>
            <small>Средний чек · {money(m.avg)}</small>
            {productionRows(m.sales).map((l, i) => (
              <div className="item" key={i}>
                <span>{l.name}</span>
                <b>
                  {l.qty} {l.unit}
                </b>
              </div>
            ))}
            <OrdersList orders={m.sales} />
          </>
        )}
      </div>
    </Modal>
  )
}

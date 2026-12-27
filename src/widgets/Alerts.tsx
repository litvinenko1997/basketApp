import { Reminders } from '@/widgets/Reminders'
import { useData } from '@/shared/db/useData'
import { inventoryFlag } from '@/features/catalog/inventoryFlag'
import { outstanding } from '@/entities/orders/outstanding'
import { shiftDate } from '@/shared/lib/shiftDate'
import { money } from '@/shared/lib/money'
import { visitsToday } from '@/entities/clients/visitsToday'
import { Modal } from '@/shared/ui/Modal'
import { Empty } from '@/shared/ui/Empty'
export function Alerts({ close }: { close: () => void }) {
  const { today, clients, orders, returns, products } = useData()
  const visits = visitsToday(clients, today),
    arrears = orders.filter((o) => shiftDate(o.date, o.days) < today && outstanding(o, returns) > 0),
    attention = products.filter((p) => p.active && inventoryFlag(p, today))
  return (
    <Modal title="На сегодня" close={close}>
      <div
        className="stack"
        onClick={(e) => {
          if ((e.target as Element).closest('a')) close()
        }}
      >
        <Reminders />
        <h3>Визиты · {visits.length}</h3>
        {visits.map((c) => (
          <a className="item" href={'#/clients/' + c.id} key={c.id}>
            {c.name}
            <small>{c.address}</small>
          </a>
        ))}
        <h3>Просроченные оплаты · {arrears.length}</h3>
        {arrears.map((o) => (
          <a className="item" href={'#/orders/' + o.id} key={o.id}>
            {o.buyer.name} · № {o.number}
            <b>{money(outstanding(o, returns))}</b>
          </a>
        ))}
        <h3>Склад · {attention.length}</h3>
        {attention.map((p) => (
          <a className="item" href={'#/catalog/' + p.id} key={p.id}>
            {p.name}
            <small>{inventoryFlag(p, today)}</small>
          </a>
        ))}
        {!visits.length && !arrears.length && !attention.length && <Empty text="Всё в порядке" />}
      </div>
    </Modal>
  )
}

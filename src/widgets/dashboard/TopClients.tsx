import type { Order } from '@/types/Order'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { Avatar } from '@/shared/ui/Avatar'
import { Empty } from '@/shared/ui/Empty'
import { ChevronRight } from 'lucide-react'
export function TopClients({ sales }: { sales: Order[] }) {
  const top = [...new Set(sales.map((o) => o.clientId))]
    .map((id) => ({
      id,
      name: sales.find((o) => o.clientId === id)!.buyer.name,
      total: sum(sales.filter((o) => o.clientId === id).map((o) => o.total)),
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)
  return (
    <section className="panel topClients">
      <div className="row spread">
        <h2>Топ по отгрузкам</h2>
        <a href="#/clients" className="link">
          Все <ChevronRight />
        </a>
      </div>
      {top.map((c, i) => (
        <a key={c.id} href={'#/clients/' + c.id} className="row rank">
          <Avatar name={c.name} index={i} />
          <div className="grow">
            <div className="row spread">
              <b>{c.name}</b>
              <b>{money(c.total)}</b>
            </div>
            <div className="bar">
              <i style={{ width: (100 * c.total) / (top[0].total || 1) + '%' }} />
            </div>
          </div>
        </a>
      ))}
      {!top.length && <Empty text="Пока нет продаж" />}
    </section>
  )
}

import { ContactHistory } from '@/features/clients/ContactHistory'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useData } from '@/shared/db/useData'
import { db } from '@/shared/db/db'
import { Empty } from '@/shared/ui/Empty'
import { Edit3, FileText, Check, Undo2 } from 'lucide-react'
import { ClientActions } from '@/entities/clients/ClientActions'
import { PeriodPicker } from '@/shared/ui/PeriodPicker'
import { makePeriod } from '@/shared/lib/makePeriod'
import { metrics } from '@/entities/metrics/metrics'
import { within } from '@/shared/lib/within'
import { shortDate } from '@/shared/lib/shortDate'
import { money } from '@/shared/lib/money'
import { outstanding } from '@/entities/orders/outstanding'
import { createSummary } from '@/features/pdf/createSummary'
import { PdfActions } from '@/features/pdf/PdfActions'
import { task } from '@/shared/lib/task'
import { LineList } from '@/entities/orders/LineList'
import { ReturnsList } from '@/widgets/ReturnsList'
import { markPaid } from '@/features/orders/markPaid'
import { posted } from '@/entities/orders/posted'
import { Tag } from '@/shared/ui/Tag'
import { sum } from '@/shared/lib/sum'
export function ClientDetails({ id }: { id: string }) {
  const { clients, orders, returns, today, settings } = useData(),
    c = clients.find((v) => v.id === id)
  const [p, set] = useState(makePeriod('Всё время', today)),
    [pay, filter] = useState('Все')
  const docs = useLiveQuery(
    () =>
      db.invoices
        .where('kind')
        .equals('summary')
        .and((d) => d.clientId === id)
        .reverse()
        .toArray(),
    [id],
  )
  if (!c) return <Empty text="Клиент не найден" />
  const sales = orders.filter((o) => o.clientId === id),
    refunds = returns.filter((o) => o.clientId === id)
  const m = metrics(sales, refunds, [], p, today)
  const balance = sum(sales.map((o) => outstanding(o, returns)))
  const list = sales.filter(
    (o) =>
      within(o.date, p) &&
      (pay === 'Все' ||
        (posted(o) &&
          (pay === 'Оплаченные' ? outstanding(o, returns) <= 0 : outstanding(o, returns) > 0))),
  )
  return (
    <div className="stack">
      <section className="panel stack">
        <div className="row spread wrap">
          <h2>{c.name}</h2>
          <div className="row wrap">
            <ClientActions client={c} />
            <a aria-label="Изменить клиента" className="icon" href={'#/clients/edit/' + id}>
              <Edit3 />
            </a>
          </div>
        </div>
        <div className="row wrap">
          {c.photo && <img className="facade" alt="Фасад" src={c.photo} />}
          <div className="grow stack compact">
            <b>
              {c.kind} · {c.outlet}
            </b>
            <span>
              {c.address} {c.district && ' · ' + c.district}
            </span>
            <span>
              {c.contact} ·{' '}
              <a className="link" href={'tel:' + c.phone}>
                {c.phone}
              </a>
            </span>
            <small>
              {c.inn && 'ИНН ' + c.inn + ' · '}
              {c.days ? 'Отсрочка ' + c.days + ' дн.' : 'Предоплата'} · Визиты: {c.schedule}{' '}
              {c.gps && ' · ' + c.gps}
            </small>
          </div>
        </div>
        <form
          className="row wrap"
          onSubmit={(e) => {
            e.preventDefault()
            const notes = String(new FormData(e.currentTarget).get('notes'))
            void task(() => db.clients.update(c.id, { notes }), 'Заметка сохранена')
          }}
        >
          <input className="grow" name="notes" placeholder="Заметка о клиенте" defaultValue={c.notes} />
          <button>Сохранить заметку</button>
        </form>
      </section>
      <ContactHistory client={c} />
      <div className="row spread wrap">
        <PeriodPicker value={p} change={set} all />
        <button
          className="primary"
          disabled={!m.count}
          onClick={() =>
            void task(
              () =>
                createSummary(
                  m.sales,
                  c,
                  settings,
                  p.mode === 'Всё время' ? p.mode : shortDate(p.from) + ' — ' + shortDate(p.to),
                ),
              'Сводная накладная сохранена',
            )
          }
        >
          <FileText />
          Сводная накладная
        </button>
      </div>
      <section className="panel stats">
        {[
          ['Заказы · ' + m.count, m.revenue],
          ['Возвраты · ' + m.refundCount, m.returned],
          ['Поступило', m.paid],
          [balance < 0 ? 'Переплата за всё время' : 'Баланс к оплате за всё время', Math.abs(balance)],
        ].map(([label, n]) => (
          <div key={label}>
            <small>{label}</small>
            <h2>{money(Number(n))}</h2>
          </div>
        ))}
      </section>
      {!!docs?.length && (
        <section className="panel stack">
          <h2>Сводные документы</h2>
          {docs.map((d) => (
            <div className="item wrap" key={d.id}>
              <div>
                № {d.number} · {d.period}
                <small>{money(d.total)}</small>
              </div>
              <PdfActions id={d.id} />
            </div>
          ))}
        </section>
      )}
      <section className="panel stack">
        <div className="row spread wrap">
          <h2>История заказов · {list.length}</h2>
          <select
            aria-label="Оплаты"
            className="auto"
            value={pay}
            onChange={(e) => filter(e.target.value)}
          >
            {['Все', 'Оплаченные', 'К оплате'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        {list.map((o) => (
          <div key={o.id} className="history">
            <div className="row spread wrap">
              <a className="link" href={'#/orders/' + o.id}>
                № {o.number} · {shortDate(o.date)}
              </a>
              <Tag value={o.status} />
              <b>{money(o.total)}</b>
            </div>
            <div className="row wrap">
              <PdfActions id={o.id} compact />
              {outstanding(o, returns) > 0 && (
                <button
                  onClick={() => {
                    if (confirm('Отметить оплату остатка ' + money(outstanding(o, returns)) + '?'))
                      void task(
                        () => markPaid(o, sum([o.paid, outstanding(o, returns)])),
                        'Оплата учтена',
                      )
                  }}
                >
                  <Check />
                  Оплатить остаток
                </button>
              )}
            </div>
            <details>
              <summary>Состав заказа · {o.lines.length}</summary>
              <LineList lines={o.lines} />
            </details>
          </div>
        ))}
        {list.length === 0 && <Empty text="Нет заявок" />}
      </section>
      <section className="panel stack">
        <div className="row spread wrap">
          <h2>Возвраты · {money(m.returned)}</h2>
          <a href={'#/returns/new/' + id} className="btn">
            <Undo2 />
            Оформить возврат
          </a>
        </div>
        <ReturnsList records={m.refunds} />
      </section>
    </div>
  )
}

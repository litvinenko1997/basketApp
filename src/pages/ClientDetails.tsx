import { round } from '@/shared/lib/round'
import { OrderTimeline } from '@/entities/orders/OrderTimeline'
import { PaymentHistory } from '@/entities/orders/PaymentHistory'
import { paymentLabel } from '@/entities/orders/paymentLabel'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { minimumFor } from '@/entities/orders/minimumFor'
import { ZoomImage } from '@/shared/ui/ZoomImage'
import { ContactHistory } from '@/features/clients/ContactHistory'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useData } from '@/shared/db/useData'
import { db } from '@/shared/db/db'
import { Empty } from '@/shared/ui/Empty'
import { Save, Edit3, FileText, Undo2, ChevronRight } from 'lucide-react'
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

import { posted } from '@/entities/orders/posted'
import { Tag } from '@/shared/ui/Tag'
import { payments } from '@/entities/metrics/payments'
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
  const { debt, credit } = payments(sales, refunds, today)
  const list = sales.filter(
    (o) =>
      within(shipmentDay(o) ?? o.date, p) &&
      (pay === 'Все' ||
        (posted(o) &&
          (pay === 'Оплаченные' ? outstanding(o, returns) <= 0 : outstanding(o, returns) > 0))),
  )
  return (
    <div className="stack editor clientPage">
      <section className="panel stack docCard">
        <div className="row spread wrap">
          <h2>{c.name}</h2>
          <div className="row wrap clientActions">
            <ClientActions client={c} />
            <a aria-label="Изменить клиента" className="icon" href={'#/clients/edit/' + id}>
              <Edit3 />
            </a>
          </div>
        </div>
        <div className="customerInfo">
          {c.photo && <ZoomImage src={c.photo} alt="Фасад" className="facade" />}
          <dl className="facts">
            <div>
              <dt>Точка</dt>
              <dd>
                {c.kind} · {c.outlet}
              </dd>
            </div>
            <div>
              <dt>Адрес</dt>
              <dd>
                {c.address} {c.district && ' · ' + c.district}
              </dd>
            </div>
            <div>
              <dt>Контакт</dt>
              <dd>
                {c.contact} ·{' '}
                <a className="link" href={'tel:' + c.phone}>
                  {c.phone}
                </a>
              </dd>
            </div>
            {c.inn && (
              <div>
                <dt>ИНН</dt>
                <dd>{c.inn}</dd>
              </div>
            )}
            <div>
              <dt>Оплата</dt>
              <dd>{paymentLabel(c)}</dd>
            </div>
            <div>
              <dt>Минимум</dt>
              <dd>{minimumFor(settings, c) ? money(minimumFor(settings, c)) : 'Не задан'}</dd>
            </div>
            <div>
              <dt>Визиты</dt>
              <dd>{c.schedule}</dd>
            </div>
            {c.gps && (
              <div>
                <dt>GPS</dt>
                <dd>{c.gps}</dd>
              </div>
            )}
          </dl>
        </div>
        <form
          className="noteForm"
          onSubmit={(e) => {
            e.preventDefault()
            const notes = String(new FormData(e.currentTarget).get('notes'))
            void task(() => db.clients.update(c.id, { notes }), 'Заметка сохранена')
          }}
        >
          <input className="grow" name="notes" placeholder="Заметка о клиенте" defaultValue={c.notes} />
          <button className="icon tint" aria-label="Сохранить заметку" title="Сохранить заметку">
            <Save />
          </button>
        </form>
      </section>
      <ContactHistory client={c} />
      <div className="row spread wrap clientPeriod">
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
          ['Выручка · отгрузок ' + m.count, m.revenue],
          [
            'Доход торгового · ' + (settings.commission ?? 0) + '%',
            round((m.revenue * (settings.commission ?? 0)) / 100),
          ],
          ['Возвраты · ' + m.refundCount, m.returned],
          ['Оплачено по отгрузкам', m.paid],
          ['Долг за всё время', debt],
          ...(credit ? [['К зачёту', credit]] : []),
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
                № {o.number} · {shipmentDay(o) ? 'Отгрузка' : 'План'}{' '}
                {shortDate(shipmentDay(o) ?? o.date)}
              </a>
              <Tag value={o.status} />
              <b>{money(o.total)}</b>
            </div>
            <div className="row wrap">
              <PdfActions
                key={JSON.stringify([o.status, o.paid, o.total, o.transfers, o.refunded])}
                id={o.id}
                compact
              />
              {outstanding(o, returns) > 0 && (
                <a href={'#/orders/' + o.id} className="link">
                  К оплате {money(outstanding(o, returns))}
                  <ChevronRight />
                </a>
              )}
            </div>
            <OrderTimeline order={o} />
            <PaymentHistory order={o} />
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

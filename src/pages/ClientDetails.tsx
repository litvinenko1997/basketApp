import { income } from '@/entities/metrics/income'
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
import { Sections } from '@/shared/ui/Sections'
import { ClientSales } from '@/widgets/analytics/ClientSales'
import { VisitQueue } from '@/widgets/VisitQueue'
import { visitQueue } from '@/entities/clients/visitQueue'
import { RemoveButton } from '@/features/removal/RemoveButton'
import { VisitSchedule } from '@/features/clients/VisitSchedule'
import { visitLabel } from '@/features/clients/visitLabel'
import { StagePicker } from '@/features/clients/StagePicker'
import { ClientSourceDetails } from '@/features/clients/ClientSourceDetails'
import { ClientStatement } from '@/features/clients/ClientStatement'
export function ClientDetails({ id, section }: { id: string; section?: string }) {
  const { clients, orders, returns, today, settings } = useData(),
    c = clients.find((v) => v.id === id)
  const [tab, go] = useState(section === 'visits' ? 'Визиты' : 'Обзор')
  const [filterPeriod, set] = useState(makePeriod('Всё время', today))
  const p = filterPeriod.mode === 'Период' ? filterPeriod : makePeriod(filterPeriod.mode, today)
  const [pay, filter] = useState('Все')
  const docs = useLiveQuery(
    () =>
      db.invoices
        .where('kind')
        .anyOf(['summary', 'statement'])
        .and((d) => d.clientId === id)
        .reverse()
        .sortBy('date'),
    [id],
  )
  if (!c) return <Empty text="Клиент не найден" />
  const sales = orders.filter((o) => o.clientId === id),
    refunds = returns.filter((o) => o.clientId === id)
  const m = metrics(sales, refunds, [], p, today, settings.deductReturns)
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
            <RemoveButton kind="client" id={id} />
            <a aria-label="Изменить клиента" className="icon" href={'#/clients/edit/' + id}>
              <Edit3 />
            </a>
          </div>
        </div>
        <div className="row wrap">
          <StagePicker client={c} />
          {c.route && (
            <span className="tag">
              Рейс {c.route}
              {c.stop ? ' · № ' + c.stop : ''}
            </span>
          )}
          <span className="tag blue">{c.exchange === false ? 'Без обмена' : 'Обмен'}</span>
          <small>
            {c.outlet} · {c.address}
          </small>
        </div>
        <Sections
          items={['Обзор', 'Контакты', 'Визиты', 'Заказы', 'Возвраты', 'Аналитика']}
          active={tab}
          select={(label) => {
            go(label)
            if (label === 'Аналитика' && p.mode === 'Всё время') set(makePeriod('30 дней', today))
          }}
        />
        {tab === 'Контакты' && (
          <>
            {c.source && <ClientSourceDetails source={c.source} />}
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
                    {[c.contact, c.position].filter(Boolean).join(' · ')}{' '}
                    {c.phone ? (
                      <a className="link" href={'tel:' + c.phone}>
                        {c.phone}
                      </a>
                    ) : (
                      <a className="link" href={'#/clients/edit/' + c.id}>
                        Добавить телефон
                      </a>
                    )}
                  </dd>
                </div>
                {c.phones?.map((v) => (
                  <div key={v.phone}>
                    <dt>{v.position || 'Телефон'}</dt>
                    <dd>
                      {v.name || c.contact || 'Дополнительный номер'} ·{' '}
                      <a className="link" href={'tel:' + v.phone}>
                        {v.phone}
                      </a>
                    </dd>
                  </div>
                ))}
                <div>
                  <dt>График работы</dt>
                  <dd style={{ whiteSpace: 'pre-line' }}>{c.hours || 'Не указан'}</dd>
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
                  <dd>{visitLabel(c)}</dd>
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
              <input
                className="grow"
                name="notes"
                placeholder="Заметка о клиенте"
                defaultValue={c.notes}
              />
              <button className="icon tint" aria-label="Сохранить заметку" title="Сохранить заметку">
                <Save />
              </button>
            </form>
          </>
        )}
      </section>
      {tab === 'Визиты' && (
        <>
          <VisitSchedule client={c} />
          <VisitQueue rows={visitQueue([c], sales, today)} />
          <ContactHistory client={c} />
        </>
      )}
      {tab !== 'Визиты' && tab !== 'Контакты' && (
        <>
          <div className="row spread wrap clientPeriod">
            <PeriodPicker value={p} change={set} all />
            {tab === 'Обзор' && (
              <div className="row wrap statementActions">
                <ClientStatement client={c} orders={sales} returns={refunds} period={p} change={set} />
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
            )}
          </div>
          {tab === 'Аналитика' && <ClientSales period={p} id={id} />}
          {tab === 'Обзор' && (
            <section className="panel stats">
              {[
                ['Выручка', m.revenue],
                ['Отгружено · ' + m.count, m.gross],
                [
                  'Доход торгового · ' + (settings.commission ?? 0) + '%',
                  income(m.revenue, settings.commission),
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
          )}
          {tab === 'Обзор' && !!docs?.length && (
            <section className="panel stack">
              <h2>Сводные документы</h2>
              {docs.map((d) => (
                <div className="item wrap" key={d.id}>
                  <div>
                    <b>
                      {d.kind === 'statement' ? 'Акт сверки' : 'Сводная накладная'} № {d.number}
                    </b>
                    <small>{d.period}</small>
                    <small>
                      {d.kind === 'statement'
                        ? d.pdf
                          ? d.status + ' · ' + money(d.total)
                          : 'Обновится при открытии'
                        : money(d.total)}
                    </small>
                  </div>
                  <div className="row wrap">
                    <PdfActions id={d.id} />
                    <RemoveButton kind={d.kind === 'statement' ? 'statement' : 'summary'} id={d.id} />
                  </div>
                </div>
              ))}
            </section>
          )}
          {tab === 'Заказы' && (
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
                    {posted(o) && outstanding(o, returns) > 0 && (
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
          )}
          {tab === 'Возвраты' && (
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
          )}
        </>
      )}
    </div>
  )
}

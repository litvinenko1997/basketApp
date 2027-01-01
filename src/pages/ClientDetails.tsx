import { Trash2 as DeleteInvoiceIcon } from 'lucide-react'
import {deleteInvoice} from '@/features/pdf/deleteInvoice'
import { income } from '@/entities/metrics/income'
import { paymentLabel } from '@/entities/orders/paymentLabel'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { minimumFor } from '@/entities/orders/minimumFor'
import { ZoomImage } from '@/shared/ui/ZoomImage'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useData } from '@/shared/db/useData'
import { db } from '@/shared/db/db'
import { Empty } from '@/shared/ui/Empty'
import {
  Save,
  Edit3,
  FileText,
  Undo2,
  ArrowLeftRight,
  DollarSign,
  Percent,
  KeyRound,
  Copy,
  RefreshCw,
} from 'lucide-react'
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
import { ReturnsList } from '@/widgets/ReturnsList'

import { posted } from '@/entities/orders/posted'
import { Tag } from '@/shared/ui/Tag'
import { payments } from '@/entities/metrics/payments'
import { settleStatus } from '@/entities/orders/settleStatus'
import { Sections } from '@/shared/ui/Sections'
import { ClientSales } from '@/widgets/analytics/ClientSales'
import { VisitQueue } from '@/widgets/VisitQueue'
import { visitQueue } from '@/entities/clients/visitQueue'
import { RemoveButton } from '@/features/removal/RemoveButton'
import { removeClientCredentials } from '@/features/clients/removeClientCredentials'
import { VisitSchedule } from '@/features/clients/VisitSchedule'
import { visitLabel } from '@/features/clients/visitLabel'
import { StagePicker } from '@/features/clients/StagePicker'
import { ClientSourceDetails } from '@/features/clients/ClientSourceDetails'
import { ClientStatement } from '@/features/clients/ClientStatement'
import { generateClientCredentials } from '@/features/clients/generateClientCredentials'
import { syncClientCredentials } from '@/features/clients/syncClientCredentials'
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
  const credentialsDate = c.portalCreatedAt ? shortDate(c.portalCreatedAt.slice(0, 10)) : 'Не указана'
  const sales = orders.filter((o) => o.clientId === id),
    refunds = returns.filter((o) => o.clientId === id)
  const m = metrics(sales, refunds, [], p, today, settings.deductReturns)
  const { debt, credit } = payments(sales, refunds, today)
  const list = sales
    .filter((o) => {
      const date = shipmentDay(o)
      return (
        !o.invoiceDeleted && date !== null &&
        within(date, p) &&
        (pay === 'Все' ||
          (posted(o) &&
            (pay === 'Оплаченные' ? outstanding(o, returns) <= 0 : outstanding(o, returns) > 0)))
      )
    })
    .sort(
      (a, b) =>
        (shipmentDay(b) ?? '').localeCompare(shipmentDay(a) ?? '') || b.created.localeCompare(a.created),
    )
  return (
    <div className="stack editor clientPage">
      <section className="panel stack docCard">
        <div className="row spread clientHeader">
          <h2>{c.name}</h2>
          <div className="row clientActions">
            <ClientActions client={c} />
            {tab !== 'Визиты' && tab !== 'Контакты' && tab !== 'Аналитика' && (
              <PeriodPicker value={p} change={set} all compact />
            )}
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
        </>
      )}
      {tab !== 'Визиты' && tab !== 'Контакты' && (
        <>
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
              <button
                className="credentialIcon"
                aria-label={c.portalLogin ? 'Создать новые данные доступа' : 'Создать логин и пароль'}
                title={c.portalLogin ? 'Сгенерировать новые логин и пароль' : 'Создать логин и пароль'}
                onClick={() =>
                  void task(
                    () => generateClientCredentials(c.id),
                    c.portalLogin ? 'Данные доступа обновлены' : 'Данные доступа созданы',
                  )
                }
              >
                <KeyRound />
              </button>
            </div>
          )}
          {tab === 'Аналитика' && <ClientSales period={p} id={id} changePeriod={set} />}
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
          {tab === 'Обзор' && c.portalLogin && c.portalPassword && (
            <section className="panel clientCredentials" aria-label="Данные доступа клиента">
              <div className="row spread clientCredentialsHeader">
                <h2>Данные доступа</h2>
                <div className="row clientCredentialsActions">
                  <button
                    className="icon"
                    title="Синхронизировать данные доступа с JSON-базой"
                    aria-label="Синхронизировать данные доступа с JSON-базой"
                    onClick={() =>
                      void task(
                        () => syncClientCredentials(c.id),
                        'Данные доступа синхронизированы с JSON-базой',
                      )
                    }
                  >
                    <RefreshCw />
                  </button>
                  <button
                    className="icon"
                    title="Скопировать логин, пароль и дату"
                    aria-label="Скопировать данные доступа"
                    onClick={() =>
                      void task(
                        () => navigator.clipboard.writeText(`${c.portalLogin}\n${c.portalPassword}`),
                        'Данные доступа скопированы',
                      )
                    }
                  >
                    <Copy />
                  </button>
                  <button
                    className="icon danger"
                    title="Отозвать доступ"
                    aria-label="Отозвать доступ"
                    onClick={() => {
                      if (confirm('Отозвать доступ к кабинету клиента? История заказов сохранится.')) {
                        void task(() => removeClientCredentials(c.id), 'Доступ клиента отозван')
                      }
                    }}
                  >
                    <KeyRound />
                  </button>
                </div>
              </div>
              <dl>
                <div>
                  <dt>Логин</dt>
                  <dd>{c.portalLogin}</dd>
                </div>
                <div>
                  <dt>Пароль</dt>
                  <dd>{c.portalPassword}</dd>
                </div>
                <div className="credentialCreatedAt">
                  <dt>Создано</dt>
                  <dd>{credentialsDate}</dd>
                </div>
              </dl>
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
                <h2>Накладные · {list.length}</h2>
                <select
                  aria-label="Статус накладной"
                  className="auto"
                  value={pay}
                  onChange={(e) => filter(e.target.value)}
                >
                  {['Все', 'Оплаченные', 'К оплате'].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>
              {list.map((o) => {
                const paymentStatus = settleStatus(o)
                const statusLabel =
                  paymentStatus === 'Оплачен'
                    ? 'Оплачена'
                    : paymentStatus === 'Частично оплачен'
                      ? 'Частично оплачена'
                      : paymentStatus === 'Отгружен'
                        ? 'Не оплачена'
                        : paymentStatus === 'Подтверждён'
                          ? 'Ожидает отгрузки'
                          : paymentStatus === 'Отменён'
                            ? 'Отменена'
                            : 'Ожидает'
                const attachedReturns = refunds.filter(
                  (record) =>
                    record.settlementOrderId === o.id || o.includedReturnIds?.includes(record.id),
                )
                return (
                  <article key={o.id} className="clientInvoice">
                    <div className="row spread clientInvoiceHeading">
                      <a className="clientInvoiceTitle" href={'#/orders/' + o.id}>
                        Накладная № {o.number}
                      </a>
                      <div className="row clientInvoiceMeta">
                        <Tag value={statusLabel} />
                      </div>
                    </div>
                    <div className="clientInvoiceFooter">
                      <small>{shortDate(shipmentDay(o) ?? o.date)}</small>
                      <div className="row clientInvoiceFooterMeta">
                        <PdfActions
                          key={JSON.stringify([o.status, o.paid, o.total, o.transfers, o.refunded])}
                          id={o.id}
                          compact
                        />
                        <button type="button" className="icon danger" title="Удалить накладную" aria-label={'Удалить накладную № '+o.number} onClick={()=>{
if(confirm('Удалить накладную № '+o.number+' у вас и у клиента? Заказ, оплаты и возвраты сохранятся. Отменить удаление нельзя.'))void task(()=>deleteInvoice(o),'Накладная удалена. Кабинет клиента обновится при синхронизации.')
}}><DeleteInvoiceIcon/></button>
<strong>{money(Math.max(0, o.total - (o.returnCredit ?? 0)))}</strong>
                      </div>
                    </div>
                    {!!attachedReturns.length && (
                      <div className="row clientInvoiceReturns" aria-label="Возвраты по накладной">
                        {attachedReturns.map((record) => {
                          const resolution = record.resolution ?? 'Возврат денег'
                          const quantity = record.lines
                            .map((line) => line.qty + ' ' + line.unit)
                            .join(', ')
                          const label =
                            resolution === 'Возврат денег'
                              ? 'Возврат $'
                              : resolution === 'Обмен'
                                ? 'Обмен'
                                : 'Скидка %'
                          return (
                            <span
                              className="orderReturnIcon"
                              key={record.id}
                              title={label + ' · ' + quantity}
                              aria-label={label + ' · ' + quantity}
                            >
                              {resolution === 'Обмен' ? (
                                <ArrowLeftRight />
                              ) : resolution === 'Скидка' ? (
                                <Percent />
                              ) : (
                                <DollarSign />
                              )}
                              <span>{label}</span>
                              <span>{quantity}</span>
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </article>
                )
              })}
              {list.length === 0 && <Empty text="Нет накладных" />}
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

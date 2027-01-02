import { useEntryState } from '@/shared/lib/useEntryState'
import { SalesControl } from '@/widgets/dashboard/SalesControl'
import { Forecast } from '@/widgets/dashboard/Forecast'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { Reminders } from '@/widgets/Reminders'
import { useState } from 'react'
import {
  ShoppingBag,
  Wallet,
  ReceiptText,
  Undo2,
  Plus,
  UserPlus,
  ChevronRight,
  CloudUpload,
} from 'lucide-react'
import { collections } from '@/entities/metrics/collections'
import { useData } from '@/shared/db/useData'
import { makePeriod } from '@/shared/lib/makePeriod'
import { previousPeriod } from '@/entities/metrics/previousPeriod'
import { metrics } from '@/entities/metrics/metrics'
import { series } from '@/entities/metrics/series'
import { sum } from '@/shared/lib/sum'
import { shortDate } from '@/shared/lib/shortDate'
import { money } from '@/shared/lib/money'
import { changePercent } from '@/entities/metrics/changePercent'
import { Metric } from '@/widgets/dashboard/Metric'
import { SalesChart } from '@/widgets/dashboard/SalesChart'
import { TopClients } from '@/widgets/dashboard/TopClients'
import { PeriodPicker } from '@/shared/ui/PeriodPicker'
import { OrdersList } from '@/widgets/OrdersList'
import { within } from '@/shared/lib/within'
import { getDevice } from '@/shared/db/getDevice'
import { task } from '@/shared/lib/task'
import { uploadBackup } from '@/features/sync/uploadBackup'
import { navigate } from '@/shared/lib/navigate'
import { MetricDetails } from '@/widgets/dashboard/MetricDetails'
export function Dashboard() {
  const { today, orders, clients, returns, products, settings } = useData()
  const [detail, open] = useState('')
  const [filter, set] = useEntryState('dashboard.filter', makePeriod('Сегодня', today))
  const p = filter.mode === 'Период' ? filter : makePeriod(filter.mode, today)
  const now = metrics(orders, returns, clients, p, today, settings.deductReturns),
    prev = metrics(orders, returns, clients, previousPeriod(p), today, settings.deductReturns)
  const expenses = Object.entries(settings.trips ?? {})
    .filter(([date]) => date >= p.from && date <= p.to)
    .sort(([a], [b]) => b.localeCompare(a))
    .flatMap(([date, t]) => t.expenses.map((e) => ({ ...e, date })))
  const spent = sum(expenses.map((e) => e.amount))
  const received = sum(collections(orders, p.from, p.to).map((e) => e.after - e.before))
  const items = series(p, now.sales, now.refunds, now.entries)
  const growth = changePercent(now.growth, prev.growth)
  const returnShare = now.revenue > 0 ? Math.round((now.returned / now.revenue) * 1000) / 10 : null
  return (
    <div className="dashboard stack">
      <div className="toolbar row spread wrap">
        <PeriodPicker value={p} change={set} />
        <div className="row actions">
          <button
            className="icon mobileBackup"
            aria-label="Бэкап в GitHub"
            onClick={async () => {
              if ((await getDevice()).token) void task(() => uploadBackup(), 'Бэкап отправлен')
              else navigate('profile/backup')
            }}
          >
            <CloudUpload />
          </button>
          <a className="icon" aria-label="Новый клиент" title="Новый клиент" href="#/clients/new">
            <UserPlus />
          </a>
          <a className="btn primary" aria-label="Новый заказ" title="Новый заказ" href="#/orders/new">
            <Plus />
          </a>
        </div>
      </div>
      {!orders.length && (!settings.company || !products.length || !clients.length) && (
        <a
          className="panel welcome"
          href={!settings.company ? '#/profile' : !products.length ? '#/catalog/new' : '#/clients/new'}
        >
          <img src="./sales.svg" alt="" />
          <div className="grow">
            <h2>Подготовка к первому заказу</h2>
            <small>
              {!settings.company
                ? 'Заполните реквизиты для накладных'
                : !products.length
                  ? 'Добавьте первый товар в каталог'
                  : 'Добавьте покупателя в раздел клиентов'}
            </small>
          </div>
          <ChevronRight size={17} />
        </a>
      )}
      <Reminders />
      <div className="metrics">
        <Metric
          open={open}
          name="Выручка"
          value={money(now.revenue)}
          current={now.revenue}
          prev={prev.revenue}
          icon={Wallet}
          color="violet"
          values={items.map((i) => i.net)}
        />
        <Metric
          open={open}
          name="Заказы"
          value={String(now.count)}
          current={now.count}
          prev={prev.count}
          icon={ShoppingBag}
          color="sky"
          values={items.map((i) => i.count)}
        />
        <Metric
          open={open}
          name="Средний чек"
          value={money(now.avg)}
          current={now.avg}
          prev={prev.avg}
          icon={ReceiptText}
          color="mint"
          values={items.map((i) => i.avg)}
        />
        <Metric
          open={open}
          name="Возвраты"
          value={money(now.returned)}
          current={now.returned}
          prev={prev.returned}
          icon={Undo2}
          color="coral"
          values={items.map((i) => i.returns)}
          note={
            now.refundCount +
            ' шт. · ' +
            (returnShare === null ? '—' : String(returnShare).replace('.', ',')) +
            '% от выручки'
          }
        />
      </div>
      {detail && <MetricDetails data={now} name={detail} close={() => open('')} period={p} />}
      {!!expenses.length && (
        <details className="panel">
          <summary>Расходы рейсов · {money(spent)}</summary>
          <div className="stack compact">
            {expenses.map((e) => (
              <div key={e.id} className="row spread">
                <span>
                  {e.label}
                  <small style={{ display: 'block' }}>
                    {shortDate(e.date)} ·{' '}
                    {e.clientId
                      ? (clients.find((c) => c.id === e.clientId)?.name ?? 'Удалённая точка')
                      : 'Общий расход'}
                  </small>
                </span>
                <b>{money(e.amount)}</b>
              </div>
            ))}
            <div className="row spread">
              Собрано <b>{money(received)}</b>
            </div>
            <div className="row spread">
              После расходов <b>{money(sum([received, -spent]))}</b>
            </div>
            <small>Расходы не уменьшают комиссию торгового.</small>
          </div>
        </details>
      )}
      <Forecast revenue={now.revenue} cash={now.cash} gross={now.gross} />
      <SalesControl />
      <div className="dashGrid">
        <SalesChart items={items} />
        <TopClients sales={now.sales} />
      </div>
      <div className="dashGrid">
        <section className="panel recent">
          <div className="row spread">
            <h2>Последние заявки</h2>
            <a href="#/orders" className="link">
              Все заявки <ChevronRight />
            </a>
          </div>
          <OrdersList orders={orders.filter((o) => within(shipmentDay(o) ?? o.date, p)).slice(0, 5)} />
        </section>
        <section className="panel payments stack">
          <h2>Оплата заказов</h2>
          <div className="row">
            <div
              className="donut"
              style={{ background: 'conic-gradient(#7655f4 ' + now.share + '%,#eeeafa 0)' }}
            >
              <b>{now.share}%</b>
            </div>
            <div className="stack grow">
              <div className="row spread">
                <small>Оплачено</small>
                <b>{money(now.paid)}</b>
              </div>
              <div className="row spread">
                <small>Остаток</small>
                <b>{money(now.debt)}</b>
              </div>
              <div className="row spread">
                <small>Просрочено</small>
                <b className="danger">{money(now.overdue)}</b>
              </div>
            </div>
          </div>
          {now.credit > 0 && (
            <div className="item">
              <span>Переплата</span>
              <b>{money(now.credit)}</b>
            </div>
          )}
          <div className="item">
            <span>Добавлено карточек</span>
            <b>
              +{now.growth} · {growth === null ? 'новые' : growth + '%'}
            </b>
          </div>
          <div className="item">
            <span>Клиенты с первой отгрузкой</span>
            <b>{now.newBuyers}</b>
          </div>
          <small>Изменения рассчитаны к предыдущему периоду той же длины.</small>
        </section>
      </div>
    </div>
  )
}

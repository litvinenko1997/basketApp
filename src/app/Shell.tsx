import { useRouteHash } from '@/shared/lib/useRouteHash'
import { ReturnInboxContext } from '@/features/clients/ReturnInboxContext'
import { useClientReturnRequests } from '@/features/clients/useClientReturnRequests'
import { backToSource } from '@/shared/lib/backToSource'
import { PushSettings } from '@/features/clients/PushSettings'
import { overdueDelivery } from '@/entities/orders/overdueDelivery'
import { useContactReminder } from '@/features/clients/useContactReminder'
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ChartNoAxesCombined,
  CloudUpload,
  WifiOff,
  Wifi,
  Bell,
  ChevronDown,
  ChevronLeft,
} from 'lucide-react'
import { useData } from '@/shared/db/useData'
import { navigation } from '@/app/navigation'
import { Brand } from '@/shared/ui/Brand'
import { Avatar } from '@/shared/ui/Avatar'
import { Alerts } from '@/widgets/Alerts'
import { Router } from '@/app/Router'
import { getDevice } from '@/shared/db/getDevice'
import { task } from '@/shared/lib/task'
import { uploadBackup } from '@/features/sync/uploadBackup'
import { navigate } from '@/shared/lib/navigate'
import { inventoryFlag } from '@/features/catalog/inventoryFlag'
import { outstanding } from '@/entities/orders/outstanding'
import { visitQueue } from '@/entities/clients/visitQueue'
import { dueDate } from '@/entities/orders/dueDate'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { isOpen } from '@/entities/orders/isOpen'
export function Shell() {
  const data = useData(),
    { orders, clients, settings, today, online, products, returns } = data
  useContactReminder(clients, orders)
  const hash = useRouteHash('#/dashboard')
  const [alerts, setAlerts] = useState(false)
  const device = useLiveQuery(getDevice, [])
  const inbox = useClientReturnRequests(import.meta.env.DEV || !!device?.portalKey)
  const returnCount = inbox.requests.filter(
    (r) => r.status === 'pending' && !returns.some((a) => a.id === r.id),
  ).length
  useEffect(() => setAlerts(false), [hash])
  const [route, query = ''] = hash.replace(/^#\/?/, '').split('?')
  const [section, id, param, pathDelivery] = route.split('/')
  const delivery = pathDelivery || new URLSearchParams(query).get('date') || undefined
  const routeKey = section === 'clients' && id && id !== 'new' && id !== 'edit' ? 'client:' + id : hash
  const active = navigation.find((n) => n.key === section) ?? navigation[0]
  const title = id
    ? ((
        {
          clients:
            id === 'new'
              ? 'Новый клиент'
              : id === 'edit'
                ? 'Редактирование клиента'
                : 'Карточка клиента',
          orders: id === 'new' ? 'Новый заказ' : id === 'edit' ? 'Изменить заявку' : 'Карточка заявки',
          returns: id === 'new' ? 'Новый возврат' : id === 'edit' ? 'Изменить возврат' : 'Акт возврата',
          catalog: id === 'new' ? 'Новый товар' : id === 'edit' ? 'Изменить товар' : 'Карточка товара',
        } as Record<string, string>
      )[active.key] ?? active.label)
    : active.label
  const count = orders.filter(
    (o) =>
      (o.date === today && isOpen(o)) ||
      (o.status === 'Черновик' && o.comment === 'Заявка отправлена клиентом через личный кабинет'),
  ).length
  const badge =
    visitQueue(clients, orders, today).length ||
    products.some((p) => p.active && inventoryFlag(p, today)) ||
    orders.some((o) => overdueDelivery(o, today)) ||
    orders.some((o) => shipmentDay(o) && dueDate(o) < today && outstanding(o, returns) > 0)
  const agent = settings.agent || 'Администратор'
  return (
    <div className="shell">
      <aside>
        <Brand />
        <nav>
          {navigation.map((n) => (
            <a
              key={n.key}
              aria-label={n.label}
              title={n.label}
              aria-current={active.key === n.key ? 'page' : undefined}
              className={active.key === n.key ? 'active' : ''}
              href={'#/' + n.key}
            >
              <n.icon />
              <span>{n.label}</span>
              {n.key === 'orders' && count > 0 && <em>{count}</em>}
              {n.key === 'returns' && returnCount > 0 && <em>{returnCount}</em>}
            </a>
          ))}
        </nav>
        <div className="sideBottom stack">
          <button
            className="backupBtn"
            onClick={() =>
              device?.token
                ? void task(() => uploadBackup(), 'Бэкап отправлен в GitHub')
                : navigate('profile/backup')
            }
          >
            <CloudUpload />
            Бэкап в GitHub
          </button>
          <div className="connection">
            {online ? <Wifi /> : <WifiOff />}
            <span>
              {online ? 'В сети' : 'Офлайн'}
              <small>Данные на устройстве</small>
            </span>
          </div>
        </div>
      </aside>
      <main className="main">
        <header>
          <div className="row headTitle">
            {id || section === 'analytics' ? (
              <a
                className="icon"
                aria-label="Назад"
                href={
                  history.state?.basketFrom || (section === 'analytics' ? '#/dashboard' : '#/' + section)
                }
                onClick={(event) => {
                  event.preventDefault()
                  backToSource(
                    section === 'analytics'
                      ? '#/dashboard'
                      : '#/' + section + (id === 'edit' && param ? '/' + param : ''),
                  )
                }}
              >
                <ChevronLeft />
              </a>
            ) : (
              <img src="./basket.svg" alt="" />
            )}
            <h1>{title}</h1>
          </div>
          <div className="row profileLink">
            {!id && active.key !== 'analytics' && (
              <a
                href="#/analytics"
                title="Аналитика"
                aria-label="Аналитика"
                className={'reportShortcut ' + (active.key === 'dashboard' ? 'withLabel' : '')}
              >
                <ChartNoAxesCombined />
                {active.key === 'dashboard' && <span>Аналитика</span>}
              </a>
            )}
            <span className="date">
              {new Date(today + 'T12:00:00').toLocaleDateString('ru-RU', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </span>
            {!online && <WifiOff className="offline" />}
            <button className="bell icon" aria-label="Уведомления" onClick={() => setAlerts(true)}>
              <Bell />
              {!!badge && <i />}
            </button>
            <a href="#/profile" className="row">
              <Avatar name={agent} />
              <div>
                <b>{agent}</b>
                <small>Торговый представитель</small>
              </div>
              <ChevronDown size={16} />
            </a>
          </div>
        </header>
        <div className="content">
          <PushSettings profile={active.key === 'profile'} ready={!!device?.portalKey && online} />
          <ReturnInboxContext.Provider value={inbox}>
            <Router key={routeKey} section={active.key} id={id} param={param} delivery={delivery} />
          </ReturnInboxContext.Provider>
        </div>
      </main>
      {alerts && <Alerts close={() => setAlerts(false)} />}
    </div>
  )
}

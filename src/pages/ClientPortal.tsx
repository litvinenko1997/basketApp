import { orderAmount } from '@/entities/orders/orderAmount'
import { useRouteHash } from '@/shared/lib/useRouteHash'
import { backToSource } from '@/shared/lib/backToSource'
import { ReturnRequestRow } from '@/features/returns/ReturnRequestRow'
import { Negotiation } from '@/features/orders/Negotiation'
import { PushSettings } from '@/features/clients/PushSettings'
import { draftCache } from '@/features/clients/portalCache'
import { useEffect, useState } from 'react'
import {
  CalendarDays,
  MapPin,
  AlertTriangle,
  ChevronRight,
  ClipboardList,
  Eye,
  LogOut,
  Minus,
  Package,
  Pencil,
  Plus,
  Undo2,
  UserRound,
  Repeat,
  Trash2,
} from 'lucide-react'
import './orderReview.css'
import { Brand } from '@/shared/ui/Brand'
import { ProductCard } from '@/entities/catalog/ProductCard'
import { ProductInfo } from '@/entities/catalog/ProductInfo'
import { inventoryFlag } from '@/features/catalog/inventoryFlag'
import { Search } from '@/shared/ui/Search'
import { Tag } from '@/shared/ui/Tag'
import { matches } from '@/shared/lib/matches'
import { money } from '@/shared/lib/money'
import { moscowDay } from '@/shared/lib/moscowDay'
import { shortDate } from '@/shared/lib/shortDate'
import { orderDeliveryDate } from '@/shared/lib/orderDeliveryDate'
import { clientOrderAmount } from '@/shared/lib/clientOrderAmount'
import { orderCardStatus } from '@/entities/orders/orderCardStatus'
import { visiblePortalProducts } from '@/entities/clients/visiblePortalProducts'
import { day } from '@/shared/lib/day'
import { Modal } from '@/shared/ui/Modal'
import { clientRequestAmount } from '@/features/clients/clientRequestAmount'
import { submitClientReturn } from '@/features/clients/submitClientReturn'
import { submitClientOrder } from '@/features/clients/submitClientOrder'
import { updateClientOrder } from '@/features/clients/updateClientOrder'
import { useClientPortalHistory } from '@/features/clients/useClientPortalHistory'
import { PdfActions } from '@/features/pdf/PdfActions'
import { createDocument } from '@/features/pdf/createDocument'
import { canEditClientOrder } from '@/shared/lib/canEditClientOrder'
import { deleteClientOrder } from '@/features/clients/deleteClientOrder'
import { remaining } from '@/entities/orders/remaining'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { returnEligibility } from '@/entities/orders/returnEligibility'
import { LineList } from '@/entities/orders/LineList'
import { snapshotLine } from '@/entities/orders/snapshotLine'
import { signOut } from '@/features/auth/signOut'
import type { ClientOrderRequest } from '@/types/ClientOrderRequest'
import type { ClientReturnRequest } from '@/types/ClientReturnRequest'
import type { Line } from '@/types/Line'
import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { PhoneAction } from '@/shared/ui/PhoneAction'
import { ReturnMarker } from '@/entities/returns/ReturnMarker'
import { shiftDate } from '@/shared/lib/shiftDate'
import { outstanding } from '@/entities/orders/outstanding'
import { SelectFilter } from '@/shared/ui/SelectFilter'
import { OrderCard } from '@/entities/orders/OrderCard'
import { DEFAULT_CLIENT_RETURN_OPTIONS } from '@/types/ReturnResolution'
import type { ReturnResolution } from '@/types/ReturnResolution'
import { DEFAULT_EXCHANGE_WINDOW_DAYS, exchangeWindowOpen } from '@/entities/orders/exchangeWindow'
import { makePeriod } from '@/shared/lib/makePeriod'
import { within } from '@/shared/lib/within'
import { ReturnsToolbar } from '@/features/returns/ReturnsToolbar'
import { ReturnsHistoryPanel } from '@/features/returns/ReturnsHistoryPanel'

const clientNavigation = [
  { key: 'catalog', label: 'Каталог', icon: Package },
  { key: 'orders', label: 'Заявки', icon: ClipboardList },
  { key: 'returns', label: 'Возвраты', icon: Undo2 },
  { key: 'profile', label: 'Профиль', icon: UserRound },
]
const minimumSendingIndicatorMs = 350

type ClientOrderPreview = {
  id: string
  version: string
  title: string
  deliveryDate: string
  address?: string
  status: string
  lines: Line[]
  total: number
  comment: string
  adjustment?: number
  returnCredit?: number
  cancellationReason?: string
  document?: Order
  documentReturns?: ReturnRecord[]
}

import { QuickCart } from '@/features/clients/QuickCart'
import { SupplyCalendar } from '@/features/clients/SupplyCalendar'
import { Outbox } from '@/features/clients/Outbox'
import { QueuedRequest } from '@/features/clients/sendPortalRequest'
export function ClientPortal() {
  const { history, accessVerified, error, identity } = useClientPortalHistory()
  const hash = useRouteHash('#/catalog')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Record<string, number>>({})
  const [submitted, setSubmitted] = useState<ClientOrderRequest[]>([])
  const [submittedReturns, setSubmittedReturns] = useState<ClientReturnRequest[]>([])
  const [editingRequestId, setEditingRequestId] = useState('')
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [reviewed, setReviewed] = useState('')
  const [openedPreview, setOrderPreview] = useState<ClientOrderPreview | null>(null)
  const [returningOrderId, setReturningOrderId] = useState('')
  const [choosingInvoice, chooseInvoice] = useState(false)
  const [linkedOrderId, setLinkedOrderId] = useState('')
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({})
  const [returnReason, setReturnReason] = useState('')
  const [returnResolution, setReturnResolution] = useState<ReturnResolution>('Обмен')
  const [returnComment, setReturnComment] = useState('')
  const [returnNotice, setReturnNotice] = useState('')
  const [returnSectionNotice, setReturnSectionNotice] = useState('')
  const [returnSearchQuery, setReturnSearchQuery] = useState('')
  const [returnResolutionFilter, setReturnResolutionFilter] = useState('')
  const [returnRange, setReturnPeriod] = useState(() => makePeriod('Всё время', day()))
  const [sendingReturn, setSendingReturn] = useState(false)
  const [note, setNote] = useState('')
  const [deliveryAddressId, setDeliveryAddressId] = useState('')
  const [repeatEnd, setRepeatEnd] = useState('')
  const [repeatStep, setRepeatStep] = useState(1)
  const [repeatWeekdays, setRepeatWeekdays] = useState(false)
  const [seriesAction, setSeriesAction] = useState<
    | { kind: 'edit'; request: ClientOrderRequest }
    | { kind: 'delete'; request: ClientOrderRequest }
    | null
  >(null)
  const [seriesScope, setSeriesScope] = useState<'only' | 'following'>('only')
  const session = localStorage.getItem('basket.session') ?? ''
  const favoriteKey = 'basket.favorites.' + identity?.clientId
  const [favorites, favorite] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem(favoriteKey) ?? '[]'),
  )
  const [restored, setRestored] = useState(false)
  useEffect(() => {
    let active = true
    void draftCache
      .get(session)
      .then((d) => {
        if (!active || !d) return
        setNote(d.note ?? '')
        setSelected(d.selected)
        setEditingRequestId(d.editingRequestId)
        setDeliveryAddressId(d.deliveryAddressId)
        setRepeatEnd(d.repeatEnd)
        setRepeatStep(d.repeatStep)
        setRepeatWeekdays(d.repeatWeekdays)
        setSeriesScope(d.seriesScope)
        setReturningOrderId(d.returningOrderId)
        setLinkedOrderId(d.linkedOrderId ?? '')
        setReturnQuantities(d.returnQuantities)
        setReturnReason(d.returnReason)
        setReturnResolution(d.returnResolution)
        setReturnComment(d.returnComment)
      })
      .catch(() => setNotice('Не удалось прочитать черновик'))
      .finally(() => {
        if (active) setRestored(true)
      })
    return () => {
      active = false
    }
  }, [session])
  useEffect(() => {
    if (!restored) return
    void draftCache
      .put(
        {
          selected,
          note,
          editingRequestId,
          deliveryAddressId,
          repeatEnd,
          repeatStep,
          repeatWeekdays,
          seriesScope,
          linkedOrderId,
          returningOrderId,
          returnQuantities,
          returnReason,
          returnResolution,
          returnComment,
        },
        session,
      )
      .catch(() => setNotice('Не удалось сохранить черновик на устройстве'))
  }, [
    restored,
    session,
    selected,
    note,
    editingRequestId,
    deliveryAddressId,
    repeatEnd,
    repeatStep,
    repeatWeekdays,
    seriesScope,
    linkedOrderId,
    returningOrderId,
    returnQuantities,
    returnReason,
    returnResolution,
    returnComment,
  ])
  const [categoryFilter, setCategoryFilter] = useState('')
  const [productFlag, setProductFlag] = useState('')

  useEffect(() => {
    if (!history) return
    setSubmitted((current) => {
      const next = current.filter((request) => {
        const order = history.orders.find((item) => item.id === request.id)
        if (!order) return !history.requests.some((item) => item.id === request.id)
        if (order.status !== 'Черновик') return false
        return !(
          order.lines.length === request.items.length &&
          request.items.every((item) =>
            order.lines.some((line) => line.productId === item.productId && line.qty === item.qty),
          )
        )
      })
      return next.length === current.length ? current : next
    })
  }, [history])
  useEffect(() => {
    if (!history) return
    setSubmittedReturns((current) => {
      const next = current.filter(
        (request) =>
          !history.returnRequests.some((item) => item.id === request.id) &&
          !history.returns.some((record) => record.id === request.id),
      )
      return next.length === current.length ? current : next
    })
  }, [history])

  const [route, productId] = hash.replace(/^#\/?/, '').split('/')
  const section = clientNavigation.some((item) => item.key === route) ? route : 'catalog'
  const catalogProducts = visiblePortalProducts(history?.products ?? [], history?.client)
  const product = catalogProducts.find((item) => item.id === productId)
  const clientPhone = history?.adminPhone ?? ''
  const deliveryDays = history?.deliveryDays
  const deliveryDaysKey = deliveryDays?.join(',') ?? ''
  const [businessDate, setBusinessDate] = useState(() => moscowDay(new Date().toISOString()))
  const [deliveryDate, setDeliveryDate] = useState(() => orderDeliveryDate(new Date(), deliveryDays))
  useEffect(() => {
    setDeliveryDate(orderDeliveryDate(new Date(), deliveryDays))
    const timer = setInterval(() => {
      setDeliveryDate(orderDeliveryDate(new Date(), deliveryDays))
      setBusinessDate(moscowDay(new Date().toISOString()))
    }, 15000)
    return () => clearInterval(timer)
  }, [deliveryDaysKey])
  const pendingRequests = new Map(
    [...(history?.requests ?? []), ...submitted].map((request) => [request.id, request]),
  )
  const submittedById = pendingRequests
  const requests = [...pendingRequests.values()].filter(
    (request) => !history?.orders.some((order) => order.id === request.id),
  )
  const orders = [...(history?.orders ?? [])]
    .filter((o) => !o.invoiceDeleted)
    .sort((a, b) => b.created.localeCompare(a.created))
  const returns = [...(history?.returns ?? [])].sort((a, b) => b.date.localeCompare(a.date))
  const editingRequest = pendingRequests.get(editingRequestId)
  const editingOrder = orders.find((order) => order.id === editingRequestId)
  const activeDeliveryDate = editingRequest?.deliveryDate ?? editingOrder?.date ?? deliveryDate
  const availableProducts = catalogProducts.filter(
    (item) =>
      item.active &&
      (!item.expires || item.expires >= activeDeliveryDate) &&
      (!item.produced || item.produced <= activeDeliveryDate) &&
      (item.stockMode !== 'tracked' || item.stock >= item.pack),
  )
  const products = availableProducts
  const rows = products.filter(
    (item) =>
      matches(search, item.name, item.sku, item.barcode, item.category, item.manufacturer) &&
      (!categoryFilter || item.category === categoryFilter) &&
      (!productFlag ||
        (productFlag === 'Избранное'
          ? favorites.includes(item.id)
          : productFlag === 'Мало товара'
            ? item.stockMode === 'tracked' && (item.stock < item.pack || item.stock <= item.minimum)
            : productFlag === 'Под заказ'
              ? item.stockMode === 'daily'
              : productFlag === 'Без остатка'
                ? item.stockMode === 'free'
                : productFlag === 'Архив'
                  ? !item.active
                  : inventoryFlag(item, activeDeliveryDate) === productFlag)),
  )
  const selectedRows = Object.entries(selected).map(([id, qty]) => ({
    id,
    qty,
    product: history?.products.find((item) => item.id === id),
  }))
  const minimumOrder = history?.minimumOrder ?? 0
  const invalidRows = selectedRows.filter(
    ({ id, qty, product }) =>
      !product ||
      !availableProducts.some((p) => p.id === id) ||
      qty <= 0 ||
      qty % product.pack !== 0 ||
      (product.stockMode === 'tracked' && qty > product.stock),
  )
  const invalidAddress =
    !!deliveryAddressId && !history?.client?.addresses?.some((a) => a.id === deliveryAddressId)
  const requestTotal = clientOrderAmount(
    selectedRows.map(({ qty, product: item }) => ({ qty, price: item?.price ?? 0 })),
  )
  const meetsMinimum = requestTotal >= minimumOrder
  const reviewKey = JSON.stringify([
    activeDeliveryDate,
    selectedRows.map((r) => [r.id, r.qty, r.product?.price, r.product?.name]),
    history?.client?.address,
    history?.client?.addresses,
  ])
  const reviewChanged = confirming && reviewKey !== reviewed
  const editClosed =
    !!editingRequestId &&
    ((!editingOrder && !editingRequest) ||
      (editingOrder && editingOrder.status !== 'Черновик') ||
      !canEditClientOrder(editingRequest?.createdAt ?? editingOrder?.created ?? '', activeDeliveryDate))
  const today = businessDate
  const returnPeriod = returnRange.mode === 'Период' ? returnRange : makePeriod(returnRange.mode, today)
  const returnRequestMap = new Map(
    [...submittedReturns, ...(history?.returnRequests ?? [])].map((request) => [request.id, request]),
  )
  const returnRequests = [...returnRequestMap.values()].filter(
    (request) => !returns.some((record) => record.id === request.id),
  )
  const clientReturnOptions = history?.client?.returnOptions ?? DEFAULT_CLIENT_RETURN_OPTIONS
  const exchangeWindowDays = history?.client?.exchangeWindowDays ?? DEFAULT_EXCHANGE_WINDOW_DAYS
  const availableReturnResolutions = clientReturnOptions.filter(
    (resolution) => resolution !== 'Обмен' || history?.client?.exchange !== false,
  )
  useEffect(() => {
    if (returningOrderId && !availableReturnResolutions.includes(returnResolution))
      setReturnResolution(availableReturnResolutions[0] ?? 'Обмен')
  }, [returningOrderId, availableReturnResolutions, returnResolution])
  const pendingReturnQuantities = new Map<string, number>()
  for (const request of returnRequests) {
    if (request.status === 'pending') {
      for (const item of request.items) {
        const key = JSON.stringify([request.orderId, item.productId])
        pendingReturnQuantities.set(key, (pendingReturnQuantities.get(key) ?? 0) + item.qty)
      }
    }
  }
  const returnOrders = orders.filter((order) => {
    const shipped = shipmentDay(order)
    if (!shipped || shipped > today || order.clientId !== history?.clientId) return false
    return order.lines.some((line) => {
      const key = JSON.stringify([order.id, line.productId])
      const available = remaining(order.id, line, returns).qty - (pendingReturnQuantities.get(key) ?? 0)
      const product = history?.products.find((item) => item.id === line.productId)
      const allowedResolution = availableReturnResolutions.some(
        (resolution) =>
          resolution !== 'Обмен' ||
          (product?.exchange !== false &&
            exchangeWindowOpen(shipped, today, exchangeWindowDays) &&
            returnEligibility(line, shipped, today).eligible),
      )
      return allowedResolution && available > 0
    })
  })
  const selectedReturnOrder = returnOrders.find((order) => order.id === returningOrderId)
  const linkableOrders = [
    ...requests.map((request) => ({
      id: request.id,
      label: `Заявка № З-${request.id.slice(0, 6).toUpperCase()} · ${shortDate(request.deliveryDate)}`,
    })),
    ...orders
      .filter((order) => order.status === 'Черновик')
      .map((order) => ({
        id: order.id,
        label: `Черновик № ${order.number} · ${shortDate(order.date)}`,
      })),
  ]
  const invalidLink = !!linkedOrderId && !linkableOrders.some((o) => o.id === linkedOrderId)
  const filteredReturnRequests = returnRequests.filter(
    (request) =>
      within(moscowDay(request.createdAt), returnPeriod) &&
      (!returnResolutionFilter || request.resolution === returnResolutionFilter) &&
      matches(
        returnSearchQuery,
        request.reason,
        request.resolution,
        request.comment,
        ...request.items.map(
          (item) =>
            orders
              .find((o) => o.id === request.orderId)
              ?.lines.find((l) => l.productId === item.productId)?.name ?? '',
        ),
        orders.find((order) => order.id === request.orderId)?.number ?? '',
      ),
  )
  const filteredReturnRecords = returns.filter(
    (record) =>
      within(record.date, returnPeriod) &&
      (!returnResolutionFilter || (record.resolution ?? 'Возврат денег') === returnResolutionFilter) &&
      matches(
        returnSearchQuery,
        record.number,
        record.reason,
        record.comment,
        record.resolution ?? 'Возврат денег',
        orders.find((order) => order.id === record.orderId)?.number ?? '',
        orders.find((order) => order.id === record.settlementOrderId)?.number ?? '',
        ...record.lines.map((line) => line.name),
      ),
  )
  const selectedReturnShipped = selectedReturnOrder && shipmentDay(selectedReturnOrder)
  const returnOptions =
    selectedReturnOrder && selectedReturnShipped
      ? selectedReturnOrder.lines.map((line) => {
          const key = JSON.stringify([selectedReturnOrder.id, line.productId])
          return {
            line,
            key,
            max:
              remaining(selectedReturnOrder.id, line, returns).qty -
              (pendingReturnQuantities.get(key) ?? 0),
            eligibility: returnEligibility(line, selectedReturnShipped, today),
            exchangeWindowOpen: exchangeWindowOpen(selectedReturnShipped, today, exchangeWindowDays),
            product: history?.products.find((item) => item.id === line.productId),
          }
        })
      : []
  const selectedReturnItems = returnOptions.filter(
    ({ key, max, eligibility, exchangeWindowOpen: withinExchangeWindow, product }) =>
      (returnResolution !== 'Обмен' || (eligibility.eligible && withinExchangeWindow)) &&
      Number.isInteger(returnQuantities[key]) &&
      returnQuantities[key] > 0 &&
      returnQuantities[key] <= max &&
      (returnResolution !== 'Обмен' || product?.exchange !== false),
  )
  const invalidReturnKeys = Object.keys(returnQuantities).filter(
    (key) => returnQuantities[key] !== 0 && !selectedReturnItems.some((item) => item.key === key),
  )
  const returnExchangeBlocked =
    history?.client?.exchange === false ||
    (!!selectedReturnShipped && !exchangeWindowOpen(selectedReturnShipped, today, exchangeWindowDays)) ||
    returnOptions.some(({ key, product }) => returnQuantities[key] > 0 && product?.exchange === false)
  const [actId, openAct] = useState('')
  const act = returns.find((r) => r.id === actId)
  const currentDocument = orders.find((item) => item.id === openedPreview?.id)
  const orderPreview =
    openedPreview &&
    openedPreview.version === JSON.stringify([currentDocument, pendingRequests.get(openedPreview.id)])
      ? openedPreview
      : null
  useEffect(() => {
    if (openedPreview && !orderPreview) {
      setOrderPreview(null)
      setNotice('Заявка изменилась или удалена. Проверьте обновлённый список.')
    }
  }, [openedPreview, orderPreview])
  const previewDocument = orderPreview?.document
  const previewReturns = orderPreview?.documentReturns ?? []
  const requestsTotal =
    requests.reduce(
      (total, request) => total + clientRequestAmount(request.items, history?.products ?? []),
      0,
    ) +
    orders.reduce((total, order) => {
      const localEdit = submittedById.get(order.id)
      return (
        total +
        (localEdit ? clientRequestAmount(localEdit.items, history?.products ?? []) : orderAmount(order))
      )
    }, 0)
  const title =
    section === 'catalog' && product
      ? product.name
      : clientNavigation.find((item) => item.key === section)?.label

  return (
    <div className="shell clientShell">
      <aside>
        <Brand />
        <nav>
          {clientNavigation.map((item) => (
            <a
              key={item.key}
              aria-label={item.label}
              title={item.label}
              aria-current={section === item.key ? 'page' : undefined}
              className={section === item.key ? 'active' : ''}
              href={'#/' + item.key}
            >
              <item.icon />
              <span>{item.label}</span>
            </a>
          ))}
        </nav>
      </aside>
      <main className="main">
        <header>
          <div className="row headTitle">
            <img src="./basket.svg" alt="" />
            <h1>{title}</h1>
          </div>
          <div className="row profileLink">
            <PhoneAction
              phone={clientPhone}
              label="Позвонить"
              missingLabel="Телефон администратора не указан"
              className="btn"
              text="Позвонить"
            />
          </div>
        </header>
        <div className="content clientContent">
          <Outbox
            session={session}
            onSent={(r) => {
              if ('orderId' in r) setSubmittedReturns((old) => [...old.filter((x) => x.id !== r.id), r])
              else setSubmitted((old) => [...old.filter((x) => x.id !== r.id), r])
              const message =
                'orderId' in r
                  ? 'Заявка на возврат из очереди принята сервером.'
                  : 'Заказ из очереди принят сервером.'
              if (section === 'returns') setReturnSectionNotice(message)
              else setNotice(message)
            }}
          />
          {history?.creditBlocked && section === 'catalog' && (
            <div className="notice">
              Достигнут лимит задолженности. Для нового заказа свяжитесь с администратором.
            </div>
          )}
          <PushSettings profile={section === 'profile'} ready={accessVerified} />
          {history && !accessVerified && (
            <p role="status">Локальная копия. {error || 'Проверяем соединение…'}</p>
          )}
          {!restored || (!accessVerified && !history) ? (
            <p role="status">{error || 'Проверяем доступ…'}</p>
          ) : !history ? (
            <p role="status">Загружаем данные клиента…</p>
          ) : section === 'catalog' ? (
            productId ? (
              product?.active ? (
                <article className="panel editor stack">
                  <ProductInfo product={product} />
                  <div className="formActions clientProductDetailActions">
                    <a
                      className="btn"
                      href="#/catalog"
                      onClick={(e) => {
                        e.preventDefault()
                        backToSource('#/catalog')
                      }}
                    >
                      Назад в каталог
                    </a>
                    <button
                      type="button"
                      className="primary"
                      disabled={
                        !availableProducts.some((item) => item.id === product.id) ||
                        (product.stockMode === 'tracked' &&
                          (selected[product.id] ?? 0) + product.pack > product.stock)
                      }
                      onClick={() =>
                        setSelected({
                          ...selected,
                          [product.id]: (selected[product.id] ?? 0) + product.pack,
                        })
                      }
                    >
                      Добавить в заявку
                    </button>
                  </div>
                </article>
              ) : (
                <section className="panel">
                  <p>Этот товар больше недоступен.</p>
                  <a
                    className="btn"
                    href="#/catalog"
                    onClick={(e) => {
                      e.preventDefault()
                      backToSource('#/catalog')
                    }}
                  >
                    Вернуться в каталог
                  </a>
                </section>
              )
            ) : (
              <div className="stack clientCatalog">
                <div className="clientCatalogToolbar">
                  <Search value={search} change={setSearch} placeholder="Поиск товара" />
                </div>
                <div className="row wrap clientCatalogFilters">
                  <SelectFilter
                    label="Все категории"
                    values={products.map((item) => item.category)}
                    value={categoryFilter}
                    change={setCategoryFilter}
                  />
                  <SelectFilter
                    label="Все товары"
                    values={['Избранное', 'Мало товара', 'Срок до 7 дней', 'Под заказ', 'Без остатка']}
                    value={productFlag}
                    change={setProductFlag}
                  />
                </div>
                {!!notice && (
                  <p className="clientRequestNotice" role="status">
                    {notice}
                  </p>
                )}
                {!editingRequestId && (
                  <QuickCart
                    clientId={history.clientId}
                    orders={orders}
                    selected={selected}
                    products={availableProducts}
                    apply={setSelected}
                  />
                )}
                {!!editingRequestId && (
                  <div className="clientRequestNotice row spread wrap" role="status">
                    <span>
                      {editClosed
                        ? 'Редактирование недоступно. Проверьте статус заявки.'
                        : 'Редактирование заявки · доставка ' + shortDate(activeDeliveryDate)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          confirm(
                            'Выйти из редактирования без сохранения изменений? Исходная заявка останется.',
                          )
                        ) {
                          setSelected({})
                          setEditingRequestId('')
                          setDeliveryAddressId('')
                          setNote('')
                          setSeriesScope('only')
                          setRepeatEnd('')
                        }
                      }}
                    >
                      Отменить правки
                    </button>
                  </div>
                )}
                {rows.length ? (
                  <div className="cards">
                    {rows.map((item) => {
                      const status = inventoryFlag(item, activeDeliveryDate)
                      return (
                        <ProductCard key={item.id} product={item} status={status}>
                          <button
                            aria-pressed={favorites.includes(item.id)}
                            aria-label={'Избранное · ' + item.name}
                            className="icon"
                            onClick={() => {
                              const next = favorites.includes(item.id)
                                ? favorites.filter((id) => id !== item.id)
                                : [...favorites, item.id]
                              localStorage.setItem(favoriteKey, JSON.stringify(next))
                              favorite(next)
                            }}
                          >
                            {favorites.includes(item.id) ? '★' : '☆'}
                          </button>
                          <h2>
                            {money(item.price)} <small>/ {item.unit}</small>
                          </h2>
                          {!!selected[item.id] ? (
                            <div className="row clientProductQuantity tint">
                              <button
                                className="clientQuantityStep"
                                aria-label={'Уменьшить ' + item.name}
                                onClick={() =>
                                  setSelected(
                                    selected[item.id] <= item.pack
                                      ? Object.fromEntries(
                                          Object.entries(selected).filter(([key]) => key !== item.id),
                                        )
                                      : {
                                          ...selected,
                                          [item.id]: selected[item.id] - item.pack,
                                        },
                                  )
                                }
                              >
                                <Minus />
                              </button>
                              <b>
                                {selected[item.id]} {item.unit}
                              </b>
                              <button
                                className="clientQuantityStep"
                                aria-label={'Увеличить ' + item.name}
                                disabled={
                                  item.stockMode === 'tracked' &&
                                  selected[item.id] + item.pack > item.stock
                                }
                                onClick={() =>
                                  setSelected({
                                    ...selected,
                                    [item.id]: selected[item.id] + item.pack,
                                  })
                                }
                              >
                                <Plus />
                              </button>
                            </div>
                          ) : (
                            <button
                              className="tint"
                              aria-label={'Добавить ' + item.name + ' в заявку'}
                              disabled={item.stockMode === 'tracked' && item.pack > item.stock}
                              onClick={() => setSelected({ ...selected, [item.id]: item.pack })}
                            >
                              <Plus />В заявку
                            </button>
                          )}
                        </ProductCard>
                      )
                    })}
                  </div>
                ) : (
                  <section className="panel">
                    {products.length ? (
                      <>
                        <p>Нет товаров по выбранным фильтрам.</p>
                        <button
                          onClick={() => {
                            setSearch('')
                            setCategoryFilter('')
                            setProductFlag('')
                          }}
                        >
                          Сбросить фильтры
                        </button>
                      </>
                    ) : (
                      <p>Сейчас нет доступных товаров.</p>
                    )}
                  </section>
                )}
                {!!selectedRows.length && (
                  <div className="clientOrderActions">
                    {!!invalidRows.length && (
                      <div className="notice" role="alert">
                        <span>
                          Проверьте наличие и фасовку ·{' '}
                          {invalidRows.map((r) => r.product?.name ?? 'Удалённый товар').join(', ')}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm('Убрать недоступные позиции из корзины?'))
                              setSelected(
                                Object.fromEntries(
                                  selectedRows
                                    .filter((row) => !invalidRows.includes(row))
                                    .map((row) => [row.id, row.qty]),
                                ),
                              )
                          }}
                        >
                          Убрать недоступные
                        </button>
                      </div>
                    )}
                    <p className="clientDeliveryDate">Дата доставки {shortDate(activeDeliveryDate)}</p>
                    <div className="clientOrderTotals">
                      <p>
                        <span>Сумма заявки</span>
                        <b>{money(requestTotal)}</b>
                      </p>
                      {!meetsMinimum && (
                        <>
                          <p>
                            <span>Минимальная сумма</span>
                            <b>{money(minimumOrder)}</b>
                          </p>
                          <small>Добавьте товаров ещё на {money(minimumOrder - requestTotal)}</small>
                        </>
                      )}
                    </div>
                    <div className="clientOrderSubmitRow">
                      <button
                        className="primary"
                        disabled={
                          sending ||
                          (!editingRequestId && history?.creditBlocked) ||
                          !meetsMinimum ||
                          !!invalidRows.length
                        }
                        onClick={() => {
                          setReviewed(reviewKey)
                          setConfirming(true)
                        }}
                      >
                        {editingRequestId ? 'Сохранить изменения' : 'Отправить заявку'}
                      </button>
                      {!editingRequestId && (
                        <label className={'repeatToggle' + (repeatEnd ? ' active' : '')}>
                          <input
                            type="checkbox"
                            aria-label="Повторить на другие даты"
                            checked={!!repeatEnd}
                            onChange={(event) =>
                              setRepeatEnd(
                                event.target.checked ? shiftDate(activeDeliveryDate, repeatStep) : '',
                              )
                            }
                          />
                          <Repeat aria-hidden="true" />
                          <span>Повтор</span>
                        </label>
                      )}
                    </div>
                    {!editingRequestId && repeatEnd && (
                      <div className="orderRepeatPanel">
                        <div className="orderRepeatControls">
                          <label>
                            Интервал доставки
                            <select
                              value={repeatStep}
                              onChange={(event) => setRepeatStep(Number(event.target.value))}
                            >
                              <option value="1">Каждый день</option>
                              <option value="2">Через день · каждые 2 дня</option>
                              <option value="3">Через 2 дня · каждые 3 дня</option>
                              <option value="7">Раз в неделю</option>
                            </select>
                          </label>
                          <label>
                            До даты включительно
                            <input
                              type="date"
                              min={activeDeliveryDate}
                              value={repeatEnd}
                              onChange={(event) => setRepeatEnd(event.target.value)}
                            />
                          </label>
                        </div>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={repeatWeekdays}
                            onChange={(event) => setRepeatWeekdays(event.target.checked)}
                          />
                          Не создавать заявки в выходные
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          ) : section === 'orders' ? (
            <section className="stack">
              <SupplyCalendar
                orders={orders}
                requests={requests}
                schedule={history.schedule}
                days={history.deliveryDays}
              />
              <div className="row spread clientOrderListHeading">
                <h2>Заявки · {requests.length + orders.length}</h2>
                <b>{money(requestsTotal)}</b>
              </div>
              {!!notice && (
                <p className="clientRequestNotice" role="status">
                  {notice}
                </p>
              )}
              {requests.length || orders.length ? (
                <div className="clientHistoryList">
                  {requests.map((request) => {
                    const total = clientRequestAmount(request.items, history.products)
                    return (
                      <article className="panel clientHistoryCard clientOrderCard" key={request.id}>
                        <div className="row spread clientOrderCardHeading">
                          <div className="clientOrderCardInformation">
                            <h3>Заявка № З-{request.id.slice(0, 6).toUpperCase()}</h3>
                            {request.deliveryAddress && <small>{request.deliveryAddress}</small>}
                            <small>Доставка · {shortDate(request.deliveryDate)}</small>
                            {request.seriesId && (
                              <small aria-label="Повторяющаяся заявка">
                                <Repeat size={14} /> Повтор · каждые {request.repeatStep ?? 1} дн.
                              </small>
                            )}
                          </div>
                          <div className="clientOrderCardStatus">
                            <b>{money(total)}</b>
                            <Tag value="Ожидает" />
                          </div>
                        </div>
                        <div className="row clientOrderCardActions">
                          <PhoneAction
                            phone={clientPhone}
                            label="Позвонить администратору"
                            missingLabel="Телефон администратора не указан"
                          />
                          <button
                            className="icon"
                            aria-label="Просмотреть заявку"
                            title="Просмотреть заявку"
                            onClick={() =>
                              setOrderPreview({
                                id: request.id,
                                version: JSON.stringify([undefined, request]),
                                title: 'Заявка № З-' + request.id.slice(0, 6).toUpperCase(),
                                deliveryDate: request.deliveryDate,
                                address: request.deliveryAddress,
                                status: 'Ожидает',
                                lines: request.items.map(({ productId, qty }) => {
                                  const item = history.products.find(
                                    (product) => product.id === productId,
                                  )
                                  return item
                                    ? snapshotLine(item, qty)
                                    : {
                                        productId,
                                        sku: '',
                                        name: 'Товар',
                                        unit: '',
                                        pack: 1,
                                        priceAtOrder: 0,
                                        vat: 0,
                                        qty,
                                        lineTotal: 0,
                                        discount: 0,
                                      }
                                }),
                                total,
                                comment:
                                  request.note || 'Заявка отправлена клиентом через личный кабинет',
                              })
                            }
                          >
                            <Eye />
                          </button>
                          {canEditClientOrder(request.createdAt, request.deliveryDate) && (
                            <>
                              <button
                                className="icon"
                                aria-label="Редактировать заявку"
                                title="Редактировать заявку · до 18:00 накануне доставки"
                                onClick={() => {
                                  if (request.seriesId) {
                                    setSeriesScope('only')
                                    setSeriesAction({ kind: 'edit', request })
                                  } else {
                                    if (
                                      request.items.some(
                                        (item) =>
                                          !history.products.some(
                                            (product) => product.id === item.productId,
                                          ),
                                      )
                                    ) {
                                      setNotice(
                                        'В заявке есть товар, отсутствующий в каталоге. Свяжитесь с администратором.',
                                      )
                                      return
                                    }
                                    setSelected(
                                      Object.fromEntries(
                                        request.items.map((item) => [item.productId, item.qty]),
                                      ),
                                    )
                                    setSearch('')
                                    setDeliveryAddressId(request.deliveryAddressId ?? '')
                                    setNote(request.note ?? '')
                                    setEditingRequestId(request.id)
                                    setNotice('')
                                    location.hash = '#/catalog'
                                  }
                                }}
                              >
                                <Pencil />
                              </button>
                              <button
                                className="icon danger"
                                aria-label="Удалить заявку"
                                title="Удалить заявку · до 18:00 накануне доставки"
                                onClick={() => {
                                  if (request.seriesId) {
                                    setSeriesScope('only')
                                    setSeriesAction({ kind: 'delete', request })
                                  } else if (identity && confirm('Удалить заявку?'))
                                    void deleteClientOrder(
                                      identity.clientId,
                                      identity.sessionId,
                                      request.id,
                                    )
                                      .then(() => {
                                        setSubmitted((current) =>
                                          current.filter((item) => item.id !== request.id),
                                        )
                                        setNotice('Заявка удалена.')
                                      })
                                      .catch((cause: unknown) =>
                                        setNotice(
                                          cause instanceof Error
                                            ? cause.message
                                            : 'Не удалось удалить заявку',
                                        ),
                                      )
                                }}
                              >
                                <Trash2 />
                              </button>
                            </>
                          )}
                        </div>
                      </article>
                    )
                  })}
                  {orders.map((order) => {
                    const localEdit = submittedById.get(order.id)
                    const draftRequest: ClientOrderRequest = localEdit ?? {
                      id: order.id,
                      note: order.note,
                      createdAt: order.created,
                      clientId: order.clientId,
                      items: order.lines.map(({ productId, qty }) => ({ productId, qty })),
                      deliveryDate: order.date,
                      deliveryAddress: order.buyer.address,
                      deliveryAddressId: history.client?.addresses?.find(
                        (a) => a.address === order.buyer.address,
                      )?.id,
                      seriesId: order.repeat?.seriesId,
                    }
                    const displayTotal = localEdit
                      ? clientRequestAmount(localEdit.items, history.products)
                      : order.total
                    const displayLines = localEdit
                      ? localEdit.items.map((item) => {
                          const product = history.products.find(
                            (candidate) => candidate.id === item.productId,
                          )
                          return product
                            ? snapshotLine(product, item.qty)
                            : {
                                productId: item.productId,
                                sku: '',
                                name: 'Товар',
                                unit: '',
                                pack: 1,
                                priceAtOrder: 0,
                                vat: 0,
                                qty: item.qty,
                                lineTotal: 0,
                                discount: 0,
                              }
                        })
                      : order.lines
                    const status = orderCardStatus(order)
                    const remainingAmount = outstanding(order, returns)
                    const attachedReturns = returns.filter(
                      (record) =>
                        record.orderId === order.id ||
                        record.settlementOrderId === order.id ||
                        order.includedReturnIds?.includes(record.id),
                    )
                    const netOrderTotal = orderAmount(order)
                    return (
                      <OrderCard
                        key={order.id}
                        title={
                          <button
                            className="clientOrderTitle"
                            type="button"
                            onClick={() =>
                              setOrderPreview({
                                id: order.id,
                                version: JSON.stringify([order, localEdit]),
                                title: 'Заявка № ' + order.number,
                                deliveryDate: order.date,
                                address: draftRequest.deliveryAddress,
                                status,
                                lines: displayLines,
                                total: displayTotal,
                                comment: localEdit?.note ?? order.comment,
                                adjustment: order.adjustment,
                                returnCredit: order.returnCredit,
                                cancellationReason: order.cancellationReason,
                                document: localEdit ? undefined : order,
                                documentReturns: returns,
                              })
                            }
                          >
                            <h3>Заявка № {order.number}</h3>
                          </button>
                        }
                        deliveryDate={order.date}
                        address={draftRequest.deliveryAddress ?? order.buyer.address}
                        status={status}
                        amount={localEdit ? displayTotal : netOrderTotal}
                        cancellationReason={order.cancellationReason}
                        repeat={order.repeat}
                        payment={
                          status === 'Частично оплачена' ? { remaining: remainingAmount } : undefined
                        }
                      >
                        {identity && (
                          <Negotiation
                            order={order}
                            sessionId={identity.sessionId}
                            messages={history.discussions}
                          />
                        )}
                        {(localEdit?.note ?? order.note) && (
                          <small>{localEdit?.note ?? order.note}</small>
                        )}
                        {!!attachedReturns.length && (
                          <div className="clientOrderReturns">
                            {attachedReturns.map((record) => (
                              <ReturnMarker key={record.id} order={order} record={record} />
                            ))}
                          </div>
                        )}
                        <div className="row clientOrderCardActions">
                          <PhoneAction
                            phone={clientPhone}
                            label="Позвонить администратору"
                            missingLabel="Телефон администратора не указан"
                          />
                          {!localEdit && !order.invoiceDeleted && (
                            <PdfActions
                              id={order.id}
                              compact
                              eyeOnly
                              loadDocument={() => createDocument(order, returns)}
                            />
                          )}
                          {order.comment === 'Заявка отправлена клиентом через личный кабинет' &&
                            order.status === 'Черновик' &&
                            canEditClientOrder(order.created, order.date) && (
                              <>
                                <button
                                  className="icon"
                                  aria-label="Редактировать заявку"
                                  title="Редактировать заявку · до 18:00 накануне доставки"
                                  onClick={() => {
                                    if (
                                      draftRequest.items.some(
                                        (line) =>
                                          !history.products.some(
                                            (product) => product.id === line.productId,
                                          ),
                                      )
                                    ) {
                                      setNotice(
                                        'В заявке есть товар, отсутствующий в каталоге. Свяжитесь с администратором.',
                                      )
                                      return
                                    }
                                    if (draftRequest.seriesId) {
                                      setSeriesScope('only')
                                      setSeriesAction({ kind: 'edit', request: draftRequest })
                                      return
                                    }
                                    setDeliveryAddressId(draftRequest.deliveryAddressId ?? '')
                                    setSelected(
                                      Object.fromEntries(
                                        draftRequest.items.map(({ productId, qty }) => [productId, qty]),
                                      ),
                                    )
                                    setSearch('')
                                    setNote(draftRequest.note ?? '')
                                    setEditingRequestId(order.id)
                                    setNotice('')
                                    location.hash = '#/catalog'
                                  }}
                                >
                                  <Pencil />
                                </button>
                                <button
                                  className="icon danger"
                                  aria-label="Удалить заявку"
                                  title="Удалить заявку · до 18:00 накануне доставки"
                                  onClick={() => {
                                    if (draftRequest.seriesId) {
                                      setSeriesScope('only')
                                      setSeriesAction({ kind: 'delete', request: draftRequest })
                                      return
                                    }
                                    if (!identity || !confirm('Удалить заявку?')) return
                                    void deleteClientOrder(
                                      identity.clientId,
                                      identity.sessionId,
                                      order.id,
                                    )
                                      .then(() => {
                                        setSubmitted((current) =>
                                          current.filter((item) => item.id !== order.id),
                                        )
                                        setNotice('Заявка удалена.')
                                      })
                                      .catch((cause: unknown) =>
                                        setNotice(
                                          cause instanceof Error
                                            ? cause.message
                                            : 'Не удалось удалить заявку',
                                        ),
                                      )
                                  }}
                                >
                                  <Trash2 />
                                </button>
                              </>
                            )}
                        </div>
                      </OrderCard>
                    )
                  })}
                </div>
              ) : (
                <p>Заявок пока нет.</p>
              )}
            </section>
          ) : section === 'returns' ? (
            <section className="stack returnsPage clientReturnsPage">
              <ReturnsToolbar
                query={returnSearchQuery}
                onQueryChange={setReturnSearchQuery}
                resolution={returnResolutionFilter}
                onResolutionChange={setReturnResolutionFilter}
                period={returnPeriod}
                today={today}
                onPeriodChange={setReturnPeriod}
                addLabel="Добавить возврат"
                onAdd={() => {
                  if (!returnOrders.length) {
                    setReturnSectionNotice(
                      'Пока нет накладных, по которым доступно оформление возврата.',
                    )
                    return
                  }
                  setReturnSectionNotice('')
                  chooseInvoice(true)
                }}
              />
              {!!returnSectionNotice && (
                <p className="notice" role="status">
                  {returnSectionNotice}
                </p>
              )}
              {filteredReturnRequests.length > 0 && (
                <section className="panel stack">
                  <h3>Заявки на возврат · {filteredReturnRequests.length}</h3>
                  <div className="slimReturns">
                    {filteredReturnRequests.map((request) => (
                      <ReturnRequestRow
                        key={request.id}
                        request={request}
                        order={orders.find((item) => item.id === request.orderId)}
                      />
                    ))}
                  </div>
                </section>
              )}
              {choosingInvoice && (
                <Modal title="Выберите накладную" close={() => chooseInvoice(false)}>
                  <div className="stack">
                    {!returnOrders.length && <p>Нет доступных накладных</p>}
                    {returnOrders.map((order) => (
                      <button
                        className="item"
                        type="button"
                        key={order.id}
                        onClick={() => {
                          const shipped = shipmentDay(order)
                          const exchangeEligible =
                            !!shipped &&
                            exchangeWindowOpen(shipped, today, exchangeWindowDays) &&
                            order.lines.some(
                              (line) =>
                                history.products.find((item) => item.id === line.productId)?.exchange !==
                                  false && returnEligibility(line, shipped, today).eligible,
                            )
                          chooseInvoice(false)
                          setReturningOrderId(order.id)
                          setLinkedOrderId('')
                          setReturnQuantities({})
                          setReturnReason('')
                          setReturnResolution(
                            exchangeEligible && availableReturnResolutions.includes('Обмен')
                              ? 'Обмен'
                              : (availableReturnResolutions.find(
                                  (resolution) => resolution !== 'Обмен',
                                ) ??
                                  availableReturnResolutions[0] ??
                                  'Обмен'),
                          )
                          setReturnComment('')
                          setReturnNotice('')
                        }}
                      >
                        <span>
                          <b>
                            {order.invoiceDeleted ? 'Заказ' : 'Накладная'} № {order.number}
                          </b>
                          <small>Отгружена · {shortDate(shipmentDay(order) ?? order.date)}</small>
                        </span>
                        <span>Оформить возврат</span>
                      </button>
                    ))}
                  </div>
                </Modal>
              )}
              <ReturnsHistoryPanel
                records={filteredReturnRecords}
                onOpen={openAct}
                clients={history.client ? [history.client] : []}
                orders={orders}
                readOnly
              />
            </section>
          ) : (
            <section className="panel stack">
              <h2>Данные профиля</h2>
              {history.client ? (
                <>
                  <dl className="facts">
                    {[
                      ['Клиент', history.client.name],
                      ['Торговая точка', history.client.outlet],
                      ['Адрес', history.client.address],
                      ['Контакт', history.client.contact],
                      ['Телефон', history.client.phone],
                      ['Тип точки', history.client.kind],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value || '—'}</dd>
                      </div>
                    ))}
                  </dl>
                  <button className="btn" type="button" onClick={() => void signOut()}>
                    <LogOut />
                    Выйти
                  </button>
                </>
              ) : (
                <p>Данные профиля пока загружаются.</p>
              )}
            </section>
          )}
        </div>
      </main>
      {seriesAction && (
        <Modal
          title={
            seriesAction.kind === 'edit'
              ? 'Изменить повторяющуюся заявку'
              : 'Удалить повторяющуюся заявку'
          }
          close={() => setSeriesAction(null)}
        >
          <div className="stack">
            <p>Выберите, что изменить или удалить:</p>
            <label>
              <select
                value={seriesScope}
                onChange={(event) => setSeriesScope(event.target.value as 'only' | 'following')}
              >
                <option value="only">Только эту заявку</option>
                <option value="following">Эту и все следующие заявки серии</option>
              </select>
            </label>
            <button
              className={seriesAction.kind === 'delete' ? 'danger' : 'primary'}
              type="button"
              onClick={() => {
                const request = seriesAction.request
                setSeriesAction(null)
                if (!identity) return
                if (seriesAction.kind === 'delete') {
                  void deleteClientOrder(identity.clientId, identity.sessionId, request.id, seriesScope)
                    .then(() => {
                      setSubmitted((current) =>
                        current.filter(
                          (item) =>
                            item.id !== request.id &&
                            !(
                              seriesScope === 'following' &&
                              item.seriesId === request.seriesId &&
                              item.deliveryDate >= request.deliveryDate
                            ),
                        ),
                      )
                      setNotice('Заявка или серия заявок удалены.')
                    })
                    .catch((cause: unknown) =>
                      setNotice(cause instanceof Error ? cause.message : 'Не удалось удалить заявку'),
                    )
                  return
                }
                setSelected(Object.fromEntries(request.items.map((item) => [item.productId, item.qty])))
                setSearch('')
                setDeliveryAddressId(request.deliveryAddressId ?? '')
                setNote(request.note ?? '')
                setEditingRequestId(request.id)
                setNotice('')
                location.hash = '#/catalog'
              }}
            >
              {seriesAction.kind === 'edit' ? 'Продолжить редактирование' : 'Удалить'}
            </button>
          </div>
        </Modal>
      )}
      {confirming && (
        <Modal
          className="orderReview"
          title={editingRequestId ? 'Проверьте изменения заявки' : 'Проверьте заявку'}
          close={() => {
            if (!sending) setConfirming(false)
          }}
        >
          <div className="reviewLayout">
            {sending && (
              <div className="clientSendingOverlay" role="status" aria-live="polite">
                <span className="clientSendingSpinner" aria-hidden="true" />
                <b>{editingRequestId ? 'Сохраняем изменения…' : 'Отправляем заявку…'}</b>
                <small>Не закрывайте окно до завершения отправки.</small>
              </div>
            )}

            <div className="reviewScroll">
              {editClosed && (
                <p className="warning">Редактирование недоступно. Проверьте статус в заявках.</p>
              )}
              {reviewChanged && (
                <div className="notice" role="alert">
                  Данные доставки или товаров изменились. Проверьте заявку ещё раз.
                  <button type="button" onClick={() => setReviewed(reviewKey)}>
                    Данные проверены
                  </button>
                </div>
              )}
              {!!invalidRows.length && (
                <p className="warning">
                  Наличие товаров изменилось. Вернитесь к заявке и проверьте количество.
                </p>
              )}
              {invalidAddress && (
                <div className="notice" role="alert">
                  Прежний адрес недоступен. Выберите новый или подтвердите основной.
                  <button type="button" onClick={() => setDeliveryAddressId('')}>
                    Использовать основной адрес
                  </button>
                </div>
              )}
              <section className="reviewDelivery">
                <div>
                  <CalendarDays />
                  <strong>Доставка · {shortDate(activeDeliveryDate)}</strong>
                </div>
                {!editingRequestId && (
                  <small>После 18:00 мск — не раньше послезавтра, по графику доставки.</small>
                )}
                {!editingRequestId && repeatEnd && (
                  <div>
                    <Repeat />
                    Повтор до {shortDate(repeatEnd)}
                  </div>
                )}
                {editingRequestId && seriesScope === 'following' && (
                  <div>
                    <Repeat />
                    Изменения затронут и следующие заявки серии
                  </div>
                )}
                {history?.client && (
                  <div className="reviewAddress">
                    <MapPin />
                    <span>
                      {history.client.addresses?.find((a) => a.id === deliveryAddressId)?.address ||
                        history.client.address}
                    </span>
                    {!!history.client.addresses?.length && (
                      <label>
                        Изменить
                        <select
                          aria-label="Адрес доставки"
                          value={deliveryAddressId}
                          onChange={(event) => setDeliveryAddressId(event.target.value)}
                        >
                          <option value="">Основной адрес · {history.client.address}</option>
                          {history.client.addresses.map((address) => (
                            <option key={address.id} value={address.id}>
                              {address.label} · {address.address}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                )}
              </section>
              {!editingRequestId &&
                [...requests, ...orders.filter((o) => o.status !== 'Отменён')].some(
                  (o) => ('deliveryDate' in o ? o.deliveryDate : o.date) === activeDeliveryDate,
                ) && (
                  <p className="reviewWarning">
                    <AlertTriangle size={17} />
                    На эту дату уже есть заявка. Проверьте, нет ли повтора.
                  </p>
                )}

              <section>
                <h3>
                  Состав заявки <small>Позиций · {selectedRows.length}</small>
                </h3>
                <ul>
                  {selectedRows.map(({ id, qty, product: item }) => (
                    <li key={id}>
                      <div>
                        {item?.name ?? 'Товар больше недоступен'}
                        <small>
                          {qty} {item?.unit ?? ''}
                          {item && ' × ' + money(item.price)}
                        </small>
                      </div>
                      <b>{item ? money(clientOrderAmount([{ qty, price: item.price }])) : '—'}</b>
                    </li>
                  ))}
                </ul>
              </section>
              <label>
                Комментарий к доставке
                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Например, вход со двора"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>

              {!editingRequestId && returnOrders.length > 0 && (
                <button
                  className="reviewReturn"
                  type="button"
                  disabled={sending}
                  onClick={() => {
                    setConfirming(false)
                    chooseInvoice(true)
                    location.hash = '#/returns'
                  }}
                >
                  <Undo2 />
                  Оформить возврат
                  <ChevronRight />
                </button>
              )}
            </div>
            <footer>
              {!meetsMinimum && <small>Минимальная сумма · {money(minimumOrder)}</small>}
              <div className="reviewTotal">
                <span>{repeatEnd && !editingRequestId ? 'Сумма одной заявки' : 'Сумма заявки'}</span>
                <b>{money(requestTotal)}</b>
              </div>
              <div className="reviewButtons">
                <button
                  aria-label="Вернуться к заявке"
                  className="btn"
                  type="button"
                  disabled={sending}
                  onClick={() => setConfirming(false)}
                >
                  <Pencil /> Изменить
                </button>
                <button
                  className="primary"
                  type="button"
                  disabled={
                    sending ||
                    (!editingRequestId && history?.creditBlocked) ||
                    !meetsMinimum ||
                    editClosed ||
                    reviewChanged ||
                    invalidAddress ||
                    !!invalidRows.length
                  }
                  onClick={async () => {
                    if (
                      !identity ||
                      !meetsMinimum ||
                      invalidAddress ||
                      invalidRows.length ||
                      editClosed ||
                      reviewChanged
                    )
                      return
                    if (
                      !editingRequestId &&
                      deliveryDate !== orderDeliveryDate(new Date(), history?.deliveryDays)
                    ) {
                      setDeliveryDate(orderDeliveryDate(new Date(), history?.deliveryDays))
                      setNotice('Дата доставки изменилась. Проверьте заявку ещё раз.')
                      return
                    }
                    const startedAt = Date.now()
                    setSending(true)
                    const items = Object.entries(selected).map(([productId, qty]) => ({
                      productId,
                      qty,
                    }))
                    const address = deliveryAddressId
                      ? history?.client?.addresses?.find((address) => address.id === deliveryAddressId)
                          ?.address
                      : history?.client?.address
                    let saved = false
                    try {
                      const save = editingRequestId
                        ? updateClientOrder(
                            identity.clientId,
                            identity.sessionId,
                            editingRequestId,
                            items,
                            deliveryAddressId,
                            address,
                            seriesScope,
                            note,
                          )
                        : submitClientOrder(
                            identity.clientId,
                            identity.sessionId,
                            items,
                            deliveryAddressId,
                            address,
                            activeDeliveryDate,
                            repeatEnd ? repeatStep : undefined,
                            repeatEnd || undefined,
                            repeatEnd ? repeatWeekdays : undefined,
                            note,
                          )
                      const requestOrRequests = await save
                      const requests = Array.isArray(requestOrRequests)
                        ? requestOrRequests
                        : [requestOrRequests]
                      setSubmitted((previous) => [
                        ...previous.filter(
                          (item) => !requests.some((request) => request.id === item.id),
                        ),
                        ...requests,
                      ])
                      setNotice(
                        editingRequestId
                          ? 'Изменения заявки сохранены.'
                          : requests.length > 1
                            ? `Отправлено заявок: ${requests.length}.`
                            : 'Заявка отправлена администратору.',
                      )
                      saved = true
                    } catch (cause: unknown) {
                      if (cause instanceof QueuedRequest) saved = true
                      setNotice(
                        cause instanceof Error
                          ? cause.message
                          : editingRequestId
                            ? 'Не удалось изменить заявку'
                            : 'Не удалось отправить заявку',
                      )
                    } finally {
                      const remainingIndicatorMs = minimumSendingIndicatorMs - (Date.now() - startedAt)
                      if (remainingIndicatorMs > 0)
                        await new Promise<void>((resolve) =>
                          window.setTimeout(resolve, remainingIndicatorMs),
                        )
                      setSending(false)
                      setConfirming(false)
                      if (saved) {
                        setRepeatEnd('')
                        setSeriesScope('only')
                        setNote('')
                        setSelected({})
                        setEditingRequestId('')
                      }
                    }
                  }}
                >
                  {sending
                    ? editingRequestId
                      ? 'Сохраняем…'
                      : 'Отправляем…'
                    : editingRequestId
                      ? 'Сохранить изменения'
                      : 'Отправить заявку'}
                </button>
              </div>
            </footer>
          </div>
        </Modal>
      )}
      {act && (
        <Modal title={'Возврат № ' + act.number} close={() => openAct('')}>
          <div className="stack">
            <div className="row spread">
              <strong>{act.resolution ?? 'Возврат денег'}</strong>
              <small>{shortDate(act.date)}</small>
            </div>
            <p>
              {act.reason}
              {act.comment && ' · ' + act.comment}
            </p>
            <section className="panel stack docCard">
              <h3>Возвращённые товары</h3>
              <LineList lines={act.lines} products={history?.products ?? []} editable={false} />
              <div className="row spread">
                <strong>Стоимость товаров</strong>
                <b>{money(act.total)}</b>
              </div>
              {!!act.replacements?.length && (
                <>
                  <h3>Товары на замену</h3>
                  <LineList
                    lines={act.replacements}
                    products={history?.products ?? []}
                    editable={false}
                  />
                </>
              )}
              <div className="row spread wrap">
                <b>Акт возврата</b>
                <PdfActions
                  id={act.id}
                  compact
                  loadDocument={() => createDocument(act, returns, orders)}
                />
              </div>
            </section>
            {orders
              .filter(
                (o) =>
                  !o.invoiceDeleted &&
                  (act.orderId === o.id ||
                    act.lines.some((l) => l.sourceId === o.id) ||
                    act.settlementOrderId === o.id),
              )
              .map((o) => (
                <div key={o.id} className="row spread wrap">
                  <span>
                    {act.settlementOrderId === o.id ? 'Зачёт' : 'Исходная накладная'} № {o.number}
                  </span>
                  <PdfActions id={o.id} compact loadDocument={() => createDocument(o, returns)} />
                </div>
              ))}
          </div>
        </Modal>
      )}
      {orderPreview && (
        <Modal title={orderPreview.title} close={() => setOrderPreview(null)}>
          <div className="stack">
            <Tag value={orderPreview.status} />
            <p>Доставка · {shortDate(orderPreview.deliveryDate)}</p>
            {orderPreview.address && <p>Адрес · {orderPreview.address}</p>}
            {orderPreview.status === 'Отменена' && orderPreview.cancellationReason && (
              <p className="warning">Причина отмены · {orderPreview.cancellationReason}</p>
            )}
            <section className="panel stack docCard">
              <div className="row spread">
                <h2>Состав заказа</h2>
                <small>{orderPreview.lines.length} поз.</small>
              </div>
              <LineList lines={orderPreview.lines} products={history?.products ?? []} editable={false} />
              {orderPreview.comment && <p>{orderPreview.comment}</p>}
              {!!orderPreview.adjustment && (
                <div className="row spread">
                  <span>Скидка по возврату</span>
                  <b>−{money(orderPreview.adjustment)}</b>
                </div>
              )}
              {!!orderPreview.returnCredit && (
                <div className="row spread">
                  <span>Зачёт возвратов по актам</span>
                  <b>−{money(orderPreview.returnCredit)}</b>
                </div>
              )}
              <div className="row spread">
                <h2>Итого с учётом возвратов</h2>
                <h2>{money(orderAmount(orderPreview))}</h2>
              </div>
              {previewDocument?.status === 'Частично оплачен' && (
                <>
                  <div className="row spread">
                    <span>Получено</span>
                    <b>{money(previewDocument.paid)}</b>
                  </div>
                  <div className="row spread">
                    <span>Осталось оплатить</span>
                    <b>{money(outstanding(previewDocument, previewReturns))}</b>
                  </div>
                </>
              )}
              {previewDocument && currentDocument && (
                <PdfActions
                  id={previewDocument.id}
                  loadDocument={() => createDocument(previewDocument, previewReturns)}
                />
              )}
            </section>
          </div>
        </Modal>
      )}
      {selectedReturnOrder && (
        <Modal
          title={'Заявка на возврат · № ' + selectedReturnOrder.number}
          close={() => setReturningOrderId('')}
        >
          <div className="stack">
            <p>
              {returnResolution === 'Обмен'
                ? `Обмен доступен в течение ${exchangeWindowDays} дней после отгрузки и только после окончания срока хранения товара. `
                : 'Выберите отгруженные товары для возврата. '}
              Накладная отгружена {shortDate(selectedReturnShipped ?? selectedReturnOrder.date)}.
            </p>
            <div className="returnRows">
              {returnOptions.map(
                ({ line, key, max, eligibility, exchangeWindowOpen: withinExchangeWindow, product }) => {
                  const exchangeBlockedForLine =
                    returnResolution === 'Обмен' && product?.exchange === false
                  return (
                    <div className="item refundLine clientRefundLine" key={key}>
                      <div className="grow">
                        <b>{line.name}</b>
                        <small>
                          Отгружено {line.qty} {line.unit} · {money(line.lineTotal)}
                        </small>
                        {returnResolution === 'Обмен' &&
                        (!withinExchangeWindow || !eligibility.eligible) ? (
                          <small>
                            {!withinExchangeWindow
                              ? 'Срок обмена истёк.'
                              : 'Доступно для обмена с ' +
                                (eligibility.availableDate ? shortDate(eligibility.availableDate) : '')}
                          </small>
                        ) : (
                          <small>
                            Доступно {Math.max(0, max)} {line.unit}
                          </small>
                        )}
                        {invalidReturnKeys.includes(key) && (
                          <small role="alert" className="warning">
                            Проверьте количество и условия возврата.
                          </small>
                        )}
                        {exchangeBlockedForLine && (
                          <small className="warning">Обмен этого товара отключён.</small>
                        )}
                      </div>
                      {(returnResolution !== 'Обмен' ||
                        (withinExchangeWindow && eligibility.eligible)) &&
                        max > 0 &&
                        !exchangeBlockedForLine && (
                          <div className="counter returnQuantity">
                            <button
                              type="button"
                              aria-label={'Уменьшить возврат ' + line.name}
                              disabled={!returnQuantities[key]}
                              onClick={() =>
                                setReturnQuantities({
                                  ...returnQuantities,
                                  [key]: Math.max(0, (returnQuantities[key] ?? 0) - 1),
                                })
                              }
                            >
                              <Minus />
                            </button>
                            <input
                              type="number"
                              inputMode="numeric"
                              aria-label={'Количество к возврату ' + line.name}
                              step="1"
                              min="0"
                              max={max}
                              value={returnQuantities[key] || ''}
                              placeholder="0"
                              onChange={(event) =>
                                setReturnQuantities({
                                  ...returnQuantities,
                                  [key]: Number(event.target.value),
                                })
                              }
                            />
                            <button
                              type="button"
                              aria-label={'Увеличить возврат ' + line.name}
                              disabled={(returnQuantities[key] ?? 0) >= max}
                              onClick={() =>
                                setReturnQuantities({
                                  ...returnQuantities,
                                  [key]: (returnQuantities[key] ?? 0) + 1,
                                })
                              }
                            >
                              <Plus />
                            </button>
                          </div>
                        )}
                    </div>
                  )
                },
              )}
            </div>
            <label>
              Причина возврата *
              <select
                required
                value={returnReason}
                onChange={(event) => setReturnReason(event.target.value)}
              >
                <option value="">Выберите причину</option>
                {[
                  'Брак',
                  'Повреждение упаковки',
                  'Истёк срок годности',
                  'Пересорт',
                  'Излишек',
                  'Отказ клиента',
                  'Ошибка в заявке',
                ].map((reason) => (
                  <option key={reason}>{reason}</option>
                ))}
              </select>
            </label>
            <label>
              Предпочтительное решение
              <select
                value={returnResolution}
                onChange={(event) => setReturnResolution(event.target.value as ReturnResolution)}
              >
                {availableReturnResolutions.map((resolution) => (
                  <option
                    key={resolution}
                    value={resolution}
                    disabled={resolution === 'Обмен' && returnExchangeBlocked}
                  >
                    {resolution === 'Обмен' ? 'Обмен товара' : resolution}
                  </option>
                ))}
              </select>
            </label>
            {returnResolution === 'Обмен' && returnExchangeBlocked && (
              <small className="warning">Обмен недоступен для клиента или выбранного товара.</small>
            )}
            {returnResolution === 'Обмен' && !returnExchangeBlocked && (
              <div className="notice">
                Стоимость обмена будет зачтена в накладную и не добавится к сумме новой заявки.
              </div>
            )}
            <label>
              Привязать к заявке
              <select value={linkedOrderId} onChange={(event) => setLinkedOrderId(event.target.value)}>
                <option value="">Отдельное согласование администратором</option>
                {invalidLink && (
                  <option disabled value={linkedOrderId}>
                    Заявка больше недоступна
                  </option>
                )}
                {linkableOrders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.label}
                  </option>
                ))}
              </select>
              <small>
                {invalidLink
                  ? 'Выберите другую заявку или отдельное согласование.'
                  : returnResolution === 'Скидка'
                    ? 'Размер скидки администратор согласует отдельно.'
                    : 'При выборе заявки возврат будет принят вместе с её подтверждением.'}
              </small>
            </label>
            <label>
              Комментарий
              <textarea
                value={returnComment}
                onChange={(event) => setReturnComment(event.target.value)}
              />
            </label>
            {!!invalidReturnKeys.length && (
              <button
                type="button"
                onClick={() =>
                  setReturnQuantities(
                    Object.fromEntries(
                      Object.entries(returnQuantities).filter(
                        ([key]) => !invalidReturnKeys.includes(key),
                      ),
                    ),
                  )
                }
              >
                Убрать недоступные позиции · {invalidReturnKeys.length}
              </button>
            )}
            {!!returnNotice && <p role="status">{returnNotice}</p>}
            <button
              className="primary"
              type="button"
              disabled={
                sendingReturn ||
                invalidLink ||
                !identity ||
                !returnReason ||
                invalidReturnKeys.length > 0 ||
                !availableReturnResolutions.includes(returnResolution) ||
                !selectedReturnItems.length ||
                (returnResolution === 'Обмен' && returnExchangeBlocked)
              }
              onClick={() => {
                if (!identity || !selectedReturnOrder || invalidLink) return
                setSendingReturn(true)
                void submitClientReturn({
                  clientId: identity.clientId,
                  sessionId: identity.sessionId,
                  orderId: selectedReturnOrder.id,
                  ...(linkedOrderId ? { linkedOrderId } : {}),
                  items: selectedReturnItems.map(({ line, key }) => ({
                    productId: line.productId,
                    qty: returnQuantities[key],
                  })),
                  reason: returnReason,
                  resolution: returnResolution,
                  comment: returnComment,
                })
                  .then((request) => {
                    setSubmittedReturns((current) => [
                      ...current.filter((item) => item.id !== request.id),
                      request,
                    ])
                    setReturnSectionNotice('Заявка на возврат отправлена администратору.')
                    setReturningOrderId('')
                  })
                  .catch((cause: unknown) => {
                    if (cause instanceof QueuedRequest) {
                      setReturnSectionNotice(
                        'Возврат сохранён в очереди. Откройте кабинет при подключении к интернету для отправки.',
                      )
                      setReturningOrderId('')
                      setReturnQuantities({})
                      return
                    }
                    setReturnNotice(
                      cause instanceof Error ? cause.message : 'Не удалось отправить заявку на возврат',
                    )
                  })
                  .finally(() => setSendingReturn(false))
              }}
            >
              {sendingReturn ? 'Отправляем…' : 'Отправить заявку на возврат'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

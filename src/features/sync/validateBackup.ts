import { allocateCredits } from '@/entities/orders/allocateCredits'
import { validateReturnLinks } from './validateReturnLinks'
import { cashRefund } from '@/entities/orders/cashRefund'
import { Backup } from '@/types/Backup'
import { sum } from '@/shared/lib/sum'
import { posted } from '@/entities/orders/posted'
import { remaining } from '@/entities/orders/remaining'
import { repriceLine } from '@/entities/orders/repriceLine'
import { attachPendingReturns } from '@/features/returns/attachPendingReturns'
import { reconcileReturnCredits } from '@/entities/returns/reconcileReturnCredits'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'
import { Settings } from '@/types/Settings'
export function validateBackup(input: unknown) {
  const normalized =
    input && typeof input === 'object'
      ? (() => {
          const value = input as Record<string, unknown>
          const settings = Settings.safeParse(value.settings)
          const rawSettings =
            value.settings && typeof value.settings === 'object'
              ? (value.settings as Record<string, unknown>)
              : {}
          const normalizedSettings = Settings.parse({
            id: 'profile',
            invoiceShareTarget:
              rawSettings.invoiceShareTarget === 'share' ||
              rawSettings.invoiceShareTarget === 'telegram' ||
              rawSettings.invoiceShareTarget === 'whatsapp' ||
              rawSettings.invoiceShareTarget === 'max'
                ? rawSettings.invoiceShareTarget
                : undefined,
            agent: typeof rawSettings.agent === 'string' ? rawSettings.agent : '',
            monthlyGoal: typeof rawSettings.monthlyGoal === 'number' ? rawSettings.monthlyGoal : undefined,
            inactivityDays:
              typeof rawSettings.inactivityDays === 'number' ? rawSettings.inactivityDays : undefined,
            productInactivityDays:
              typeof rawSettings.productInactivityDays === 'number'
                ? rawSettings.productInactivityDays
                : undefined,
            deductReturns:
              typeof rawSettings.deductReturns === 'boolean'
                ? rawSettings.deductReturns
                : undefined,
            commission:
              typeof rawSettings.commission === 'number' ? rawSettings.commission : undefined,
            minimumOrder:
              typeof rawSettings.minimumOrder === 'number' ? rawSettings.minimumOrder : undefined,
            mapProvider:
              rawSettings.mapProvider === 'google' || rawSettings.mapProvider === 'yandex'
                ? rawSettings.mapProvider
                : undefined,
            position: typeof rawSettings.position === 'string' ? rawSettings.position : undefined,
            address: typeof rawSettings.address === 'string' ? rawSettings.address : undefined,
            phone: typeof rawSettings.phone === 'string' ? rawSettings.phone : undefined,
            company: typeof rawSettings.company === 'string' ? rawSettings.company : '',
            inn: typeof rawSettings.inn === 'string' ? rawSettings.inn : '',
            details: typeof rawSettings.details === 'string' ? rawSettings.details : '',
          })
          return {
            ...value,
            settings: settings.success
              ? settings.data
              : normalizedSettings,
            clients: Array.isArray(value.clients)
              ? value.clients.map((client) =>
                  client && typeof client === 'object'
                    ? (() => {
                        const copy = { ...client } as Record<string, unknown>
                        delete copy.clientPortalIds
                        return copy
                      })()
                    : client,
                )
              : value.clients,
            orders: Array.isArray(value.orders)
              ? value.orders.map((order) =>
                  order && typeof order === 'object'
                    ? (() => {
                        const copy = { ...order } as Record<string, unknown>
                        delete copy.clientPortalIds
                        return copy
                      })()
                    : order,
                )
              : value.orders,
          }
        })()
      : input
  const parsed = Backup.safeParse(normalized)
  if (!parsed.success)
    throw Error(
      'Неверный формат копии. Проверьте раздел ' + (parsed.error.issues[0]?.path.join('.') || 'basket'),
    )
  const data = parsed.data
  const migrateSettlementLinks = data.returns.some(
    (record) =>
      (!record.settlementOrderId &&
        (record.deliveryMode === 'nextOrder' ||
          record.deliveryMode === 'standalone' ||
          record.deliveryMode === 'delivered')) ||
      (record.deliveryMode === 'delivered' && !!record.deliveryDate),
  )
  if (migrateSettlementLinks) {
    const previousOrders = new Map(data.orders.map((order) => [order.id, JSON.stringify(order)]))
    for (const record of data.returns)
      if (record.deliveryMode === 'delivered' && record.deliveryDate) {
        record.deliveryMode = 'standalone'
        record.deliveredOn ??= record.deliveryDate
      }
    const attached = attachPendingReturns(data.orders, data.returns)
    data.orders = allocateCredits(reconcileReturnCredits(attached.orders, attached.records))
    data.returns = attached.records
    const changed = new Set(
      data.orders
        .filter((order) => previousOrders.get(order.id) !== JSON.stringify(order))
        .map((order) => order.id),
    )
    data.invoices = data.invoices.map((invoice) =>
      changed.has(invoice.id) || invoice.orderIds.some((id) => changed.has(id))
        ? { ...invoice, pdf: undefined }
        : invoice,
    )
  }
  for (const table of [
    data.clients,
    data.orders,
    data.products,
    data.returns,
    data.invoices,
    data.syncLogs,
  ])
    if (new Set(table.map((x) => x.id)).size !== table.length)
      throw Error('Повторяющиеся идентификаторы')
  const productCodes = data.products.map((p) => p.sku.toLowerCase()).filter(Boolean)
  if (new Set(productCodes).size !== productCodes.length) throw Error('Повторяющиеся артикулы')
  const clients = new Set(data.clients.map((c) => c.id)),
    orders = new Map(data.orders.map((o) => [o.id, o])),
    returns = new Map(data.returns.map((r) => [r.id, r])),
    assignedReturns = new Set<string>()
  validateReturnLinks(data.returns, orders)
  for (const record of data.returns)
    if (
      record.deliveryMode === 'standalone' &&
      (!record.deliveryDate || record.deliveryDate < record.date)
    )
      throw Error('Не указана дата отдельной доставки возврата')
    else if (
      record.deliveredOn &&
      record.deliveryMode !== 'standalone' &&
      record.deliveryMode !== 'delivered'
    )
      throw Error('Неверная дата доставки возврата')
    else if (record.settlementOrderId) {
      const target = orders.get(record.settlementOrderId)
      if (
        !target ||
        target.clientId !== record.clientId ||
        !posted(target) ||
        (record.deliveryMode === 'nextOrder' && !target.includedReturnIds?.includes(record.id))
      )
        throw Error('Неверная накладная зачёта возврата')
    }
  for (const order of data.orders) {
    const included = order.includedReturnIds ?? []
    if (
      new Set(included).size !== included.length ||
      included.some((id) => {
        const record = returns.get(id)
        if (
          !record ||
          record.clientId !== order.clientId ||
          (record.settlementOrderId && record.settlementOrderId !== order.id) ||
          record.deliveryMode === 'standalone' ||
          record.deliveryMode === 'delivered' ||
          (record.deliveryMode === 'nextOrder' && !posted(order)) ||
          assignedReturns.has(id)
        )
          return true
        assignedReturns.add(id)
        return false
      })
    )
      throw Error('Неверная связь возврата с накладной')
  }
  const workspace = data.workspace
  if (workspace) {
    const included = workspace.includedReturnIds ?? []
    if (
      new Set(included).size !== included.length ||
      included.some((id) => returns.get(id)?.clientId !== workspace.clientId)
    )
      throw Error('Неверная связь возврата с черновиком')
  }
  const docs = new Map(data.invoices.map((i) => [i.id, i]))
  for (const r of [...data.orders, ...data.returns]) {
    const invoice = docs.get(r.id)
    if (
      !clients.has(r.clientId) ||
      !invoice ||
      invoice.clientId !== r.clientId ||
      invoice.total !== r.total ||
      invoice.kind !== ('paid' in r ? 'order' : 'return') ||
      sum(r.lines.map((l) => l.lineTotal)) !==
        Math.round((r.total + ('paid' in r ? (r.adjustment ?? 0) : 0)) * 100) / 100
    )
      throw Error('Нарушена связь между документами и клиентами')
    if ('paid' in r) {
      const log = r.paymentChanges ?? []
      if (
        log.length &&
        (log[log.length - 1].after !== r.paid ||
          log.some((e, i) => e.before === e.after || (i > 0 && log[i - 1].after !== e.before)))
      )
        throw Error('Сумма платежей не совпадает с заявкой')

      if (
        (r.shippedOn && !posted(r)) ||
        (r.shippedOn === null && r.status === 'Отгружен') ||
        (r.shippedOn && r.status === 'Подтверждён')
      )
        throw Error('Проверьте дату отгрузки')

      if (
        sum(
          data.returns
            .filter(
              (x) =>
                x.orderId === r.id &&
                !x.settlementOrderId &&
                (x.deliveryMode === undefined || x.deliveryMode === 'delivered') &&
                x.resolution === 'Скидка',
            )
            .map((x) => x.credit ?? 0),
        ) !== (r.adjustment ?? 0) ||
        (r.refunded ?? 0) !== cashRefund(r.id, data.returns) ||
        (r.returnCredit ?? 0) !==
          sum(
            data.returns
              .filter((x) => x.settlementOrderId === r.id)
              .map((x) => returnSettlementAmount(x, r)),
          ) ||
        (r.refunded ?? 0) > r.total ||
        r.paid > r.total + (r.adjustment ?? 0) + 0.001 ||
        new Set(r.lines.map((l) => l.productId)).size !== r.lines.length
      )
        throw Error('Проверьте состав заказа')
      for (const l of r.lines) {
        const left = remaining(r.id, l, data.returns)
        if (
          l.qty % l.pack ||
          repriceLine(l, l.qty, l.discount).lineTotal !== l.lineTotal ||
          left.qty < 0 ||
          left.amount < 0
        )
          throw Error('Некорректная сумма или количество товара')
      }
    }
  }
  for (const doc of data.invoices)
    if (
      !clients.has(doc.clientId) ||
      ((doc.kind === 'order' || doc.kind === 'return') &&
        doc.orderIds.some((id) => orders.get(id)?.clientId !== doc.clientId))
    )
      throw Error('Не найден заказ в накладной')
  if (data.orders.some((o) => o.transfers?.length)) {
    const expected = allocateCredits(data.orders)
    for (const [i, o] of data.orders.entries())
      if (JSON.stringify(o.transfers ?? []) !== JSON.stringify(expected[i].transfers ?? []))
        throw Error('Неверный зачёт по накладным')
  }
  return data
}

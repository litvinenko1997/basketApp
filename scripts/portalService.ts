import { Discussion } from '../src/types/Discussion'
import { randomUUID } from 'node:crypto'
import { LoginCredentials, ClientAccount, UserDatabase, adminLogin } from '../src/types/UserAccount'
import {
  ClientOrderEditSubmission,
  ClientOrderItem,
  ClientOrderRequest,
  ClientOrderRequestDatabase,
  ClientOrderSubmission,
} from '../src/types/ClientOrderRequest'
import {
  ClientReturnRequest,
  ClientReturnRequestDatabase,
  ClientReturnSubmission,
  CLIENT_RETURN_REJECTION_REASONS,
} from '../src/types/ClientReturnRequest'
import {
  DEFAULT_DELIVERY_DAYS,
  isDeliveryDay,
  nextDeliveryDay,
} from '../src/shared/lib/deliverySchedule'
import { orderDeliveryDate } from '../src/shared/lib/orderDeliveryDate'
import { clientOrderAmount } from '../src/shared/lib/clientOrderAmount'
import { canEditClientOrder } from '../src/shared/lib/canEditClientOrder'
import { returnEligibility } from '../src/entities/orders/returnEligibility'

import { shiftDate } from '../src/shared/lib/shiftDate'
import { Buffer } from 'node:buffer'
import { z } from 'zod'
import { DeliveryAddress } from '../src/types/DeliveryAddress'
import { DeliveryDays } from '../src/types/Settings'
import { DEFAULT_CLIENT_RETURN_OPTIONS, ReturnOptions } from '../src/types/ReturnResolution'
import { DEFAULT_EXCHANGE_WINDOW_DAYS, exchangeWindowOpen } from '../src/entities/orders/exchangeWindow'

const deleteRequest = z
  .object({ clientId: z.string().min(1), preserveData: z.boolean().optional() })
  .strict()
const clientSessionRequest = z
  .object({ clientId: z.string().min(1), sessionId: z.string().min(1) })
  .strict()
const acknowledgeRequest = z
  .object({
    id: z.uuid(),
    expected: ClientOrderRequest.optional(),
    draft: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
const rejectClientReturnRequest = z
  .object({
    id: z.uuid(),
    reason: z.enum(CLIENT_RETURN_REJECTION_REASONS),
  })
  .strict()
const ClientOrderTombstones = z
  .object({
    tombstones: z.array(
      z
        .object({
          id: z.uuid(),
          clientId: z.string().min(1),
          createdAt: z.iso.datetime(),
        })
        .strict(),
    ),
  })
  .strict()
const ClientOrderSeries = z
  .object({
    id: z.uuid(),
    clientId: z.string().min(1),
    createdAt: z.iso.datetime(),
    note: z.string().max(500).optional(),
    deliveryAddressId: z.string().optional(),
    deliveryAddress: z.string().trim().max(500).optional(),
    items: z.array(z.object({ productId: z.string(), qty: z.number().int().positive() })),
    step: z.number().int().min(1).max(365),
    until: z.iso.date(),
    weekdays: z.boolean(),
    lastDate: z.iso.date(),
  })
  .strict()
const ClientOrderSeriesDatabase = z.object({ series: z.array(ClientOrderSeries) }).strict()
const editableClientOrder = z
  .object({
    id: z.string(),
    clientId: z.string(),
    created: z.string(),
    date: z.iso.date(),
    status: z.string(),
    comment: z.string(),
  })
  .passthrough()
const clientData = z
  .object({
    clientId: z.string().min(1),
    account: ClientAccount.optional(),
    client: z
      .object({
        id: z.string(),
        name: z.string(),
        outlet: z.string(),
        address: z.string(),
        contact: z.string(),
        phone: z.string(),
        kind: z.string(),
        exchange: z.boolean().optional(),
        exchangeWindowDays: z.number().int().min(1).max(365).optional(),
        returnOptions: ReturnOptions.optional(),
        portalCatalogCategories: z.array(z.string()).optional(),
        portalCatalogProductIds: z.array(z.string()).optional(),
        addresses: z.array(DeliveryAddress).optional(),
      })
      .passthrough()
      .optional(),
    publication: z.string().optional(),
    expectedPublication: z.string().optional(),
    creditBlocked: z.boolean().optional(),
    adminPhone: z.string().optional(),
    minimumOrder: z.number().nonnegative().optional(),
    deliveryDays: DeliveryDays.optional(),
    products: z.array(z.record(z.string(), z.unknown())).optional(),
    orders: z.array(z.record(z.string(), z.unknown())),
    returns: z.array(z.record(z.string(), z.unknown())),
  })
  .strict()
  .refine(
    (database) =>
      (!database.account || database.account.clientId === database.clientId) &&
      (!database.client || database.client.id === database.clientId) &&
      database.orders.every((order) => order.clientId === database.clientId) &&
      database.returns.every((record) => record.clientId === database.clientId),
    'В базе клиента обнаружены чужие записи',
  )
type ClientData = z.infer<typeof clientData>

function publicationContent(data: ClientData) {
  const { publication, expectedPublication, ...content } = data
  const byId = (a: Record<string, unknown>, b: Record<string, unknown>) =>
    String(a.id).localeCompare(String(b.id))
  return JSON.stringify(
    {
      ...content,
      orders: [...data.orders].sort(byId),
      returns: [...data.returns].sort(byId),
      products: [...(data.products ?? [])].sort(byId),
    },
    (_, value) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
        : value,
  )
}

type ClientOrderValidation = { valid: false; error: string; status: number } | { valid: true }
type ClientReturnValidation = { valid: false; error: string; status: number } | { valid: true }

function readRepeat(record: unknown) {
  if (!record || typeof record !== 'object') return undefined
  const repeat = 'repeat' in record ? record.repeat : undefined
  if (!repeat || typeof repeat !== 'object') return undefined
  const seriesId = 'seriesId' in repeat ? repeat.seriesId : undefined
  if (typeof seriesId !== 'string') return undefined
  return {
    seriesId,
    step: 'step' in repeat && typeof repeat.step === 'number' ? repeat.step : 1,
    until: 'until' in repeat && typeof repeat.until === 'string' ? repeat.until : '',
    weekdays: 'weekdays' in repeat && typeof repeat.weekdays === 'boolean' ? repeat.weekdays : false,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function customerDocument(row: Record<string, unknown>): Record<string, unknown> {
  if (!isRecord(row.seller)) return row
  const { agent, position, address, phone, company, inn, details } = row.seller
  return { ...row, seller: { id: 'profile', agent, position, address, phone, company, inn, details } }
}
function moscowDay() {
  return new Date(Date.now() + 10800000).toISOString().slice(0, 10)
}
function portalProducts(database?: ClientData) {
  const categories = database?.client?.portalCatalogCategories
  const ids = database?.client?.portalCatalogProductIds
  const products = database?.products ?? []
  if (categories === undefined && ids === undefined) return products
  return products.filter((p) => categories?.includes(String(p.category)) || ids?.includes(String(p.id)))
}
function validateClientOrderItems(
  database: ClientData,
  items: z.infer<typeof ClientOrderItem>[],
  deliveryDate: string,
): ClientOrderValidation {
  const products = portalProducts(database)
  const amountItems: { price: number; qty: number }[] = []
  for (const item of items) {
    const product = products.find((candidate) => candidate.id === item.productId)
    if (!product || product.active !== true)
      return { valid: false, error: 'Один из товаров больше недоступен', status: 409 }
    if (typeof product.price !== 'number' || !Number.isFinite(product.price) || product.price < 0)
      return { valid: false, error: 'Цена товара недоступна', status: 409 }
    if (
      typeof product.pack !== 'number' ||
      !Number.isInteger(product.pack) ||
      product.pack < 1 ||
      item.qty % product.pack
    )
      return { valid: false, error: 'Количество должно быть кратно упаковке товара', status: 400 }
    if (
      product.stockMode === 'tracked' &&
      (typeof product.stock !== 'number' || item.qty > product.stock)
    )
      return {
        valid: false,
        error: 'Недостаточно товара на складе для выбранного количества',
        status: 409,
      }
    if (typeof product.expires === 'string' && product.expires && product.expires < deliveryDate)
      return { valid: false, error: 'Срок годности товара истекает до даты доставки', status: 409 }
    if (typeof product.produced === 'string' && product.produced > deliveryDate)
      return {
        valid: false,
        error: 'Товар ещё не будет изготовлен к дате доставки',
        status: 409,
      }
    amountItems.push({ price: product.price, qty: item.qty })
  }
  const total = clientOrderAmount(amountItems)
  const minimumOrder = database.minimumOrder ?? 0
  if (total < minimumOrder)
    return {
      valid: false,
      error: 'Минимальная сумма заявки — ' + minimumOrder + ' ₽',
      status: 400,
    }
  return { valid: true }
}

function validateClientReturn(
  database: ClientData,
  submission: z.infer<typeof ClientReturnSubmission>,
  requests: z.infer<typeof ClientReturnRequestDatabase>['requests'],
  today: string,
): ClientReturnValidation {
  const allowedResolutions = database.client?.returnOptions ?? DEFAULT_CLIENT_RETURN_OPTIONS
  if (!allowedResolutions.includes(submission.resolution))
    return { valid: false, error: 'Этот способ возврата не разрешён для клиента', status: 403 }
  const order = database.orders.find((item) => item.id === submission.orderId)
  if (!order || order.clientId !== submission.clientId)
    return { valid: false, error: 'Выбранная накладная не найдена', status: 404 }
  if (order.status === 'Черновик' || order.status === 'Отменён')
    return { valid: false, error: 'Возврат возможен только по отгруженной накладной', status: 409 }
  const shippedDate =
    typeof order.shippedOn === 'string'
      ? order.shippedOn
      : order.shippedOn === undefined && order.status !== 'Подтверждён'
        ? typeof order.date === 'string'
          ? order.date
          : ''
        : ''
  if (!shippedDate || shippedDate > today)
    return { valid: false, error: 'Накладная ещё не отгружена', status: 409 }
  if (
    submission.resolution === 'Обмен' &&
    !exchangeWindowOpen(
      shippedDate,
      today,
      database.client?.exchangeWindowDays ?? DEFAULT_EXCHANGE_WINDOW_DAYS,
    )
  )
    return { valid: false, error: 'Срок обмена для клиента истёк', status: 409 }
  const lines: Record<string, unknown>[] = Array.isArray(order.lines) ? order.lines.filter(isRecord) : []
  const used = new Map<string, number>()
  for (const record of database.returns) {
    const oldLines: Record<string, unknown>[] = Array.isArray(record.lines)
      ? record.lines.filter(isRecord)
      : []
    for (const line of oldLines)
      if (
        line.sourceId === submission.orderId &&
        typeof line.productId === 'string' &&
        typeof line.qty === 'number'
      )
        used.set(line.productId, (used.get(line.productId) ?? 0) + line.qty)
  }
  for (const request of requests)
    if (
      request.status === 'pending' &&
      request.clientId === submission.clientId &&
      request.orderId === submission.orderId &&
      !database.returns.some((record) => record.id === request.id)
    )
      for (const item of request.items)
        used.set(item.productId, (used.get(item.productId) ?? 0) + item.qty)

  for (const item of submission.items) {
    const line = lines.find((candidate) => candidate.productId === item.productId)
    if (!line || typeof line.qty !== 'number')
      return { valid: false, error: 'Товар отсутствует в выбранной накладной', status: 409 }
    const product = database.products?.find((candidate) => candidate.id === item.productId)
    const expires =
      typeof line.expires === 'string' && line.expires
        ? line.expires
        : typeof product?.expires === 'string'
          ? product.expires
          : ''
    const produced =
      typeof line.produced === 'string' && line.produced
        ? line.produced
        : typeof product?.produced === 'string'
          ? product.produced
          : ''
    const shelfDays =
      typeof line.shelfDays === 'number'
        ? line.shelfDays
        : typeof product?.shelfDays === 'number'
          ? product.shelfDays
          : 0
    if (
      submission.resolution === 'Обмен' &&
      !returnEligibility({ expires, produced, shelfDays }, shippedDate, today).eligible
    )
      return {
        valid: false,
        error: 'Срок хранения товара ещё не истёк',
        status: 409,
      }
    if (submission.resolution === 'Обмен') {
      if (database.client?.exchange === false || product?.exchange === false)
        return { valid: false, error: 'Обмен для этого клиента или товара отключён', status: 409 }
    }
    const available = line.qty - (used.get(item.productId) ?? 0)
    if (item.qty > available)
      return {
        valid: false,
        error: 'Количество возврата превышает доступный остаток по накладной',
        status: 409,
      }
  }
  return { valid: true }
}

type RequestInput = AsyncIterable<Uint8Array | string> & { url?: string; method?: string }
type Output = {
  statusCode: number
  setHeader(name: string, value: string): void
  end(body: string): void
}
export function portalService(storage: {
  readFile(path: string, encoding: 'utf8'): Promise<string>
  writeJson(path: string, value: unknown): Promise<void>
  remove(path: string): Promise<void>
}) {
  const { readFile, writeJson, remove } = storage
  const file = 'users.json'
  const clientFiles = 'client-accounts'
  const orderQueueFile = 'client-order-requests.json'
  const orderSeriesFile = 'client-order-series.json'
  const orderTombstoneFile = 'client-order-deletions.json'
  const returnQueueFile = 'client-return-requests.json'
  const initial: UserDatabase = { users: [{ login: adminLogin, role: 'admin' }] }
  let queue = Promise.resolve()

  const clientFile = (clientId: string) =>
    clientFiles + '/' + Buffer.from(clientId, 'utf8').toString('base64url') + '.json'
  const send = (response: Output, status: number, value: unknown) => {
    response.statusCode = status
    response.setHeader('Content-Type', 'application/json; charset=utf-8')
    response.setHeader('Cache-Control', 'no-store')
    response.end(JSON.stringify(value))
  }
  const readDatabase = async () => {
    let text: string
    try {
      text = await readFile(file, 'utf8')
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
        await writeDatabase(initial)
        return initial
      }
      throw error
    }
    let value: unknown
    try {
      value = JSON.parse(text)
    } catch {
      throw Error('Файл .local/users.json повреждён: проверьте формат JSON')
    }
    const parsed = UserDatabase.safeParse(value)
    if (!parsed.success)
      throw Error('Файл .local/users.json не соответствует формату базы пользователей')
    const logins = parsed.data.users.map((user) => user.login.toLowerCase())
    if (
      parsed.data.users.filter((user) => user.role === 'admin').length !== 1 ||
      !parsed.data.users.some((user) => user.role === 'admin' && user.login === adminLogin) ||
      new Set(logins).size !== logins.length ||
      new Set(parsed.data.users.filter((user) => user.role === 'user').map((user) => user.clientId))
        .size !== parsed.data.users.filter((user) => user.role === 'user').length
    )
      throw Error('В файле .local/users.json есть повторяющиеся или неверные учётные записи')
    return parsed.data
  }
  const writeDatabase = async (database: UserDatabase) => {
    await writeJson(file, database)
  }
  const readClientDatabase = async (clientId: string) => {
    let text: string
    try {
      text = await readFile(clientFile(clientId), 'utf8')
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')
        return undefined
      throw error
    }
    let value: unknown
    try {
      value = JSON.parse(text)
    } catch {
      throw Error('JSON-база клиента повреждена: проверьте формат файла')
    }
    const parsed = clientData.safeParse(value)
    if (!parsed.success || parsed.data.clientId !== clientId)
      throw Error('JSON-база клиента не соответствует своей карточке')
    return parsed.data
  }
  const writeClientDatabase = async (database: ClientData) =>
    writeJson(clientFile(database.clientId), database)
  const deleteClientFile = async (clientId: string) => remove(clientFile(clientId))
  const readClientOrderQueue = async (): Promise<{ requests: z.infer<typeof ClientOrderRequest>[] }> => {
    let text: string
    try {
      text = await readFile(orderQueueFile, 'utf8')
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')
        return { requests: [] }
      throw error
    }
    let value: unknown
    try {
      value = JSON.parse(text)
    } catch {
      throw Error('Файл .local/client-order-requests.json повреждён')
    }
    const parsed = ClientOrderRequestDatabase.safeParse(value)
    if (!parsed.success) throw Error('Очередь заявок клиентов имеет неверный формат')
    return parsed.data
  }
  const writeClientOrderQueue = async (requests: ClientOrderRequest[]) =>
    writeJson(orderQueueFile, { requests })
  const readClientOrderTombstones = async () => {
    let text: string
    try {
      text = await readFile(orderTombstoneFile, 'utf8')
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')
        return { tombstones: [] }
      throw error
    }
    const parsed = ClientOrderTombstones.safeParse(JSON.parse(text))
    if (!parsed.success) throw Error('Очередь удалённых заявок повреждена')
    return parsed.data
  }
  const writeClientOrderTombstones = async (
    tombstones: z.infer<typeof ClientOrderTombstones>['tombstones'],
  ) => writeJson(orderTombstoneFile, { tombstones })
  const readClientOrderSeries = async () => {
    let text: string
    try {
      text = await readFile(orderSeriesFile, 'utf8')
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')
        return { series: [] }
      throw error
    }
    const parsed = ClientOrderSeriesDatabase.safeParse(JSON.parse(text))
    if (!parsed.success) throw Error('Расписание повторяющихся заявок повреждено')
    return parsed.data
  }
  const writeClientOrderSeries = async (series: z.infer<typeof ClientOrderSeries>[]) =>
    writeJson(orderSeriesFile, { series })
  const expandClientOrderSeries = async (today: string) => {
    await serialize(async () => {
      const queue = await readClientOrderQueue()
      const schedule = await readClientOrderSeries()
      const allowed = new Set(
        schedule.series.length
          ? (await readDatabase()).users.flatMap((u) => (u.role === 'user' ? [u.clientId] : []))
          : [],
      )
      const expanded = [...queue.requests]
      let changed = false
      const updatedSeries: z.infer<typeof ClientOrderSeries>[] = []
      for (const series of schedule.series) {
        if (!allowed.has(series.clientId)) {
          changed = true
          continue
        }
        let latest = series
        const horizon = shiftDate(today, 1)
        if (latest.lastDate >= horizon || latest.lastDate >= latest.until) {
          updatedSeries.push(latest)
          continue
        }
        const database = await readClientDatabase(latest.clientId)
        if (!database?.client || database.creditBlocked) {
          updatedSeries.push(latest)
          continue
        }
        while (latest.lastDate < horizon && latest.lastDate < latest.until) {
          const configuredDays = database.deliveryDays ?? DEFAULT_DELIVERY_DAYS
          const deliveryDays = latest.weekdays
            ? configuredDays.filter((day) => day !== 0 && day !== 6)
            : configuredDays
          if (!deliveryDays.length) break
          const next = nextDeliveryDay(shiftDate(latest.lastDate, latest.step), deliveryDays)
          if (next > latest.until) {
            latest = { ...latest, lastDate: latest.until }
            changed = true
            break
          }
          if (next > horizon) break
          if (
            next < today ||
            expanded.some((request) => request.seriesId === latest.id && request.deliveryDate === next)
          ) {
            latest = { ...latest, lastDate: next }
            changed = true
            continue
          }
          const validation = validateClientOrderItems(database, latest.items, next)
          if (!validation.valid) {
            if (next >= today) break
            latest = { ...latest, lastDate: next }
            changed = true
            continue
          }
          const generated = ClientOrderRequest.parse({
            id: randomUUID(),
            clientId: latest.clientId,
            createdAt: new Date().toISOString(),
            deliveryDate: next,
            note: latest.note,
            items: latest.items,
            deliveryAddressId: latest.deliveryAddressId,
            deliveryAddress: latest.deliveryAddress,
            seriesId: latest.id,
            repeatStep: latest.step,
            repeatUntil: latest.until,
            repeatWeekdays: latest.weekdays,
          })
          expanded.push(generated)
          latest = { ...latest, lastDate: next }
          changed = true
        }
        updatedSeries.push(latest)
      }
      if (changed) {
        await writeClientOrderQueue(expanded)
        await writeClientOrderSeries(updatedSeries)
      }
      return expanded
    })
  }
  const readClientReturnQueue = async () => {
    let text: string
    try {
      text = await readFile(returnQueueFile, 'utf8')
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')
        return { requests: [] }
      throw error
    }
    let value: unknown
    try {
      value = JSON.parse(text)
    } catch {
      throw Error('Файл .local/client-return-requests.json повреждён')
    }
    const parsed = ClientReturnRequestDatabase.safeParse(value)
    if (!parsed.success) throw Error('Очередь заявок на возврат имеет неверный формат')
    return parsed.data
  }
  const writeClientReturnQueue = async (requests: z.infer<typeof ClientReturnRequest>[]) =>
    writeJson(returnQueueFile, { requests })
  const serialize = <T>(action: () => Promise<T>) => {
    const result = queue.then(action)
    queue = result.then(
      () => undefined,
      () => undefined,
    )
    return result
  }
  const readBody = async (request: RequestInput, limit = 16_384) => {
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of request) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > limit) throw Error('Превышен допустимый размер JSON-базы клиента')
      chunks.push(buffer)
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
  }
  const threads = async () => {
    try {
      return z.array(Discussion).parse(JSON.parse(await readFile('discussions.json', 'utf8')))
    } catch (e) {
      if (e && typeof e === 'object' && 'code' in e && e.code === 'ENOENT') return []
      throw e
    }
  }
  const handle = async (request: RequestInput, response: Output) => {
    const url = new URL(request.url ?? '/', 'http://localhost')
    const pathname = url.pathname
    if (pathname === '/api/discussion') {
      const parsed = Discussion.omit({ at: true, id: true })
        .extend({ id: z.uuid().optional(), sessionId: z.string().optional() })
        .strict()
        .safeParse(await readBody(request).catch(() => null))
      if (request.method !== 'POST' || !parsed.success) {
        send(response, 400, { error: 'Укажите сообщение до 500 символов' })
        return
      }
      const m = parsed.data,
        admin = url.searchParams.get('admin') === '1'
      await serialize(async () => {
        const users = await readDatabase()
        if (
          !users.users.some(
            (u) =>
              u.role === 'user' &&
              u.clientId === m.clientId &&
              (admin || (!!m.sessionId && m.sessionId === u.sessionId)),
          )
        ) {
          send(response, 403, { error: 'Нет доступа к кабинету' })
          return
        }
        const database = await readClientDatabase(m.clientId)
        const order = database?.orders.find((o) => o.id === m.orderId)
        if (!order || order.shippedOn || order.status === 'Отменён' || order.status === 'Отгружен') {
          send(response, 409, { error: 'Заявка закрыта или ещё не синхронизирована' })
          return
        }
        const records = await threads()
        const same = records.filter(
          (r) => r.clientId === m.clientId && r.orderId === m.orderId && r.kind === m.kind,
        )
        if (m.answer) {
          const row = same.find((r) => r.id === m.id)
          if (!row || row.answer || m.kind === 'near' || admin !== (m.kind === 'change')) {
            send(response, 409, { error: 'Ответ недоступен' })
            return
          }
          row.answer = m.answer
        } else {
          if (
            admin === (m.kind === 'change') ||
            (!admin && order.status === 'Черновик') ||
            same.some((r) => !r.answer) ||
            same.length >= 20
          ) {
            send(response, 409, { error: 'Сообщение уже отправлено или недоступно' })
            return
          }
          records.push({
            id: randomUUID(),
            clientId: m.clientId,
            orderId: m.orderId,
            kind: m.kind,
            text: m.text,
            at: new Date().toISOString(),
          })
        }
        await writeJson('discussions.json', records)
        send(response, 200, { ok: true })
      })
      return
    }
    if (pathname === '/api/login') {
      const credentials = LoginCredentials.safeParse(await readBody(request))
      const database = credentials.success ? await readDatabase() : undefined
      if (
        credentials.success &&
        database?.revokedLogins?.includes(credentials.data.login.toLowerCase())
      ) {
        send(response, 401, { error: 'Доступ клиента отозван' })
        return
      }
      const user =
        credentials.success &&
        database?.users.find(
          (item) =>
            item.role === 'user' &&
            item.login === credentials.data.login &&
            item.password === credentials.data.password,
        )
      if (user && user.role === 'user' && !user.sessionId) {
        send(response, 401, { error: 'Доступ клиента отозван' })
        return
      }
      if (!user || user.role !== 'user') {
        send(response, 401, { error: 'Неверный логин или пароль' })
        return
      }
      send(response, 200, { clientId: user.clientId, sessionId: user.sessionId })
      return
    }
    if (pathname === '/api/client-orders') {
      if (request.method === 'GET') {
        await expandClientOrderSeries(moscowDay())
        const clientId = url.searchParams.get('clientId')
        const sessionId = url.searchParams.get('sessionId')
        if (clientId || sessionId) {
          const parsed = clientSessionRequest.safeParse({ clientId, sessionId })
          if (!parsed.success) {
            send(response, 400, { error: 'Не удалось проверить доступ клиента' })
            return
          }
          const requests = await serialize(async () => {
            const database = await readDatabase()
            const active = database.users.some(
              (user) =>
                user.role === 'user' &&
                user.clientId === parsed.data.clientId &&
                (user.sessionId ?? user.createdAt) === parsed.data.sessionId,
            )
            if (!active) return undefined
            const queue = await readClientOrderQueue()
            return queue.requests.filter((item) => item.clientId === parsed.data.clientId)
          })
          if (!requests) {
            send(response, 401, { error: 'Доступ клиента отозван' })
            return
          }
          send(response, 200, { requests })
          return
        }
        const queue = await serialize(readClientOrderQueue)
        const tombstones = await serialize(readClientOrderTombstones)
        send(response, 200, {
          ...queue,
          discussions: await threads(),
          deletedIds: tombstones.tombstones.map((item) => item.id),
        })
        return
      }
      if (request.method === 'POST') {
        let body: unknown
        try {
          body = await readBody(request, 64 * 1024)
        } catch {
          send(response, 400, { error: 'Некорректная клиентская заявка' })
          return
        }
        const parsed = ClientOrderSubmission.safeParse(body)
        if (!parsed.success) {
          send(response, 400, { error: 'Проверьте товары и количество в заявке' })
          return
        }
        const result = await serialize(async () => {
          const users = await readDatabase()
          const active = users.users.some(
            (user) =>
              user.role === 'user' &&
              user.clientId === parsed.data.clientId &&
              (user.sessionId ?? user.createdAt) === parsed.data.sessionId,
          )
          if (!active) return { error: 'Доступ клиента отозван', status: 401 }
          const database = await readClientDatabase(parsed.data.clientId)
          if (!database?.client)
            return { error: 'Карточка клиента ещё не синхронизирована', status: 409 }
          if (database.creditBlocked)
            return { error: 'Достигнут лимит задолженности. Свяжитесь с администратором.', status: 409 }
          const now = new Date()
          const earliest = orderDeliveryDate(now, database.deliveryDays)
          const deliveryDate =
            parsed.data.deliveryDate && parsed.data.deliveryDate > earliest
              ? parsed.data.deliveryDate
              : earliest
          if (parsed.data.repeatUntil && parsed.data.repeatUntil < deliveryDate)
            return {
              error: 'Конец повтора раньше первой доступной доставки. Проверьте даты.',
              status: 409,
            }
          if (deliveryDate < moscowDay())
            return { error: 'Дата доставки не может быть раньше текущего дня', status: 409 }
          if (!isDeliveryDay(deliveryDate, database.deliveryDays))
            return { error: 'В выбранный день доставка не осуществляется', status: 409 }
          const validation = validateClientOrderItems(database, parsed.data.items, deliveryDate)
          if (!validation.valid) return { error: validation.error, status: validation.status }
          const selectedAddress = parsed.data.deliveryAddressId
            ? database.client?.addresses?.find((address) => address.id === parsed.data.deliveryAddressId)
            : undefined
          const deliveryAddress =
            selectedAddress?.address || parsed.data.deliveryAddress || database.client?.address
          const clientRequest = ClientOrderRequest.parse({
            id: randomUUID(),
            clientId: parsed.data.clientId,
            createdAt: now.toISOString(),
            deliveryDate,
            items: parsed.data.items,
            note: parsed.data.note,
            deliveryAddressId: selectedAddress?.id,
            deliveryAddress,
            ...(parsed.data.repeatUntil
              ? {
                  seriesId: randomUUID(),
                  repeatStep: parsed.data.repeatStep ?? 1,
                  repeatUntil: parsed.data.repeatUntil,
                  repeatWeekdays: parsed.data.repeatWeekdays ?? false,
                }
              : {}),
          })
          const queue = await readClientOrderQueue()
          queue.requests.push(clientRequest)
          await writeClientOrderQueue(queue.requests)
          if (parsed.data.repeatUntil) {
            const schedule = await readClientOrderSeries()
            schedule.series.push({
              id: clientRequest.seriesId!,
              clientId: parsed.data.clientId,
              createdAt: now.toISOString(),
              note: parsed.data.note,
              deliveryAddressId: selectedAddress?.id,
              deliveryAddress,
              items: parsed.data.items,
              step: parsed.data.repeatStep ?? 1,
              until: parsed.data.repeatUntil,
              weekdays: parsed.data.repeatWeekdays ?? false,
              lastDate: deliveryDate,
            })
            if (!clientRequest.seriesId)
              await writeClientOrderQueue([
                ...queue.requests.filter((item) => item.id !== clientRequest.id),
                { ...clientRequest, seriesId: schedule.series.at(-1)?.id },
              ])
            await writeClientOrderSeries(schedule.series)
          }
          return { request: clientRequest, status: 201 }
        })
        if ('error' in result) {
          send(response, result.status, { error: result.error })
          return
        }
        send(response, result.status, { request: result.request })
        return
      }
      if (request.method === 'PUT') {
        let body: unknown
        try {
          body = await readBody(request, 64 * 1024)
        } catch {
          send(response, 400, { error: 'Некорректный запрос изменения заявки' })
          return
        }
        const parsed = ClientOrderEditSubmission.safeParse(body)
        if (!parsed.success) {
          send(response, 400, { error: 'Проверьте товары и количество в заявке' })
          return
        }
        const result = await serialize(async () => {
          const users = await readDatabase()
          const active = users.users.some(
            (user) =>
              user.role === 'user' &&
              user.clientId === parsed.data.clientId &&
              (user.sessionId ?? user.createdAt) === parsed.data.sessionId,
          )
          if (!active) return { error: 'Доступ клиента отозван', status: 401 }
          const database = await readClientDatabase(parsed.data.clientId)
          if (!database?.client)
            return { error: 'Карточка клиента ещё не синхронизирована', status: 409 }
          const orderRecord = database.orders.find((item) => item.id === parsed.data.requestId)
          const parsedOrder = orderRecord ? editableClientOrder.safeParse(orderRecord) : undefined
          if (parsedOrder && !parsedOrder.success)
            return { error: 'Заявка недоступна для изменения', status: 409 }
          const order = parsedOrder?.success ? parsedOrder.data : undefined
          const queue = await readClientOrderQueue()
          const pendingRequest = queue.requests.find(
            (item) => item.id === parsed.data.requestId && item.clientId === parsed.data.clientId,
          )
          if (
            !pendingRequest &&
            (!order || order.comment !== 'Заявка отправлена клиентом через личный кабинет')
          )
            return { error: 'Заявка не найдена', status: 404 }
          if (order && order.status !== 'Черновик')
            return { error: 'Подтверждённую или отменённую заявку изменить нельзя', status: 409 }
          const createdAt = order?.created ?? pendingRequest!.createdAt
          const deliveryDate = order?.date ?? pendingRequest!.deliveryDate
          if (!canEditClientOrder(createdAt, deliveryDate))
            return {
              error: 'Изменить заявку можно только до 18:00 дня перед доставкой',
              status: 409,
            }
          const validation = validateClientOrderItems(database, parsed.data.items, deliveryDate)
          if (!validation.valid) return { error: validation.error, status: validation.status }
          const seriesId = pendingRequest?.seriesId ?? readRepeat(orderRecord)?.seriesId
          const orderRepeat = readRepeat(orderRecord)
          const following = parsed.data.scope === 'following' && !!seriesId
          const updatedRequest = ClientOrderRequest.parse({
            id: parsed.data.requestId,
            clientId: parsed.data.clientId,
            createdAt,
            deliveryDate,
            items: parsed.data.items,
            note: parsed.data.note ?? pendingRequest?.note ?? orderRecord?.note,
            deliveryAddressId: parsed.data.deliveryAddressId ?? pendingRequest?.deliveryAddressId,
            deliveryAddress:
              parsed.data.deliveryAddress ??
              (parsed.data.deliveryAddressId
                ? database.client?.addresses?.find(
                    (address) => address.id === parsed.data.deliveryAddressId,
                  )?.address
                : pendingRequest?.deliveryAddress) ??
              database.client?.address,
            ...(seriesId
              ? {
                  seriesId,
                  repeatStep: pendingRequest?.repeatStep ?? orderRepeat?.step,
                  repeatUntil: pendingRequest?.repeatUntil ?? orderRepeat?.until,
                  repeatWeekdays: pendingRequest?.repeatWeekdays ?? orderRepeat?.weekdays,
                }
              : {}),
          })
          let requests = queue.requests
          if (following) {
            requests = queue.requests.map((item) =>
              item.clientId === updatedRequest.clientId &&
              item.seriesId === seriesId &&
              item.deliveryDate >= deliveryDate
                ? {
                    ...updatedRequest,
                    id: item.id,
                    createdAt: item.createdAt,
                    deliveryDate: item.deliveryDate,
                    seriesId,
                  }
                : item,
            )
            const queued = new Set(requests.map((item) => item.id))
            for (const item of database.orders) {
              const draft = editableClientOrder.safeParse(item)
              if (
                !draft.success ||
                draft.data.clientId !== updatedRequest.clientId ||
                draft.data.status !== 'Черновик' ||
                draft.data.comment !== 'Заявка отправлена клиентом через личный кабинет' ||
                readRepeat(item)?.seriesId !== seriesId ||
                draft.data.date < deliveryDate ||
                queued.has(draft.data.id)
              )
                continue
              const valid = validateClientOrderItems(database, parsed.data.items, draft.data.date)
              if (!valid.valid) return { error: valid.error, status: valid.status }
              requests.push(
                ClientOrderRequest.parse({
                  ...updatedRequest,
                  id: draft.data.id,
                  createdAt: draft.data.created,
                  deliveryDate: draft.data.date,
                }),
              )
            }
            const schedule = await readClientOrderSeries()
            await writeClientOrderSeries(
              schedule.series.map((series) =>
                series.clientId === updatedRequest.clientId && series.id === seriesId
                  ? {
                      ...series,
                      note: updatedRequest.note,
                      items: parsed.data.items,
                      deliveryAddressId: updatedRequest.deliveryAddressId,
                      deliveryAddress: updatedRequest.deliveryAddress,
                    }
                  : series,
              ),
            )
          } else {
            requests = queue.requests.filter((item) => item.id !== updatedRequest.id)
            requests.push(updatedRequest)
          }
          await writeClientOrderQueue(requests)
          return { request: updatedRequest, status: 200 }
        })
        if ('error' in result) {
          send(response, result.status, { error: result.error })
          return
        }
        send(response, result.status, { request: result.request })
        return
      }
      if (request.method === 'DELETE') {
        let body: unknown
        try {
          body = await readBody(request, 8 * 1024 * 1024)
        } catch {
          send(response, 400, { error: 'Некорректный запрос обработки заявки' })
          return
        }
        const clientDelete = z
          .object({
            clientId: z.string().min(1),
            sessionId: z.string().min(1),
            requestId: z.uuid(),
            scope: z.enum(['only', 'following']).default('only'),
          })
          .strict()
          .safeParse(body)
        if (clientDelete.success) {
          const deleted = await serialize(async () => {
            const users = await readDatabase()
            const active = users.users.some(
              (user) =>
                user.role === 'user' &&
                user.clientId === clientDelete.data.clientId &&
                (user.sessionId ?? user.createdAt) === clientDelete.data.sessionId,
            )
            if (!active) return { error: 'Доступ клиента отозван', status: 401 }
            const queue = await readClientOrderQueue()
            const pending = queue.requests.find(
              (item) =>
                item.id === clientDelete.data.requestId && item.clientId === clientDelete.data.clientId,
            )
            const clientDatabase = await readClientDatabase(clientDelete.data.clientId)
            const orderRecord = clientDatabase?.orders.find(
              (item) => item.id === clientDelete.data.requestId,
            )
            const editable = orderRecord
              ? editableClientOrder.safeParse(orderRecord)
              : pending
                ? {
                    success: true,
                    data: {
                      created: pending.createdAt,
                      date: pending.deliveryDate,
                      status: 'Черновик',
                      comment: 'Заявка отправлена клиентом через личный кабинет',
                    },
                  }
                : undefined
            if (!editable?.success) return { error: 'Заявка не найдена', status: 404 }
            if (
              orderRecord &&
              (orderRecord.status !== 'Черновик' ||
                orderRecord.comment !== 'Заявка отправлена клиентом через личный кабинет')
            )
              return { error: 'Подтверждённую заявку удалить нельзя', status: 409 }
            const selectedDate =
              pending?.deliveryDate ?? (typeof orderRecord?.date === 'string' ? orderRecord.date : '')
            if (!selectedDate || !canEditClientOrder(editable.data.created, selectedDate))
              return {
                error: 'Удалить заявку можно только до 18:00 дня перед доставкой',
                status: 409,
              }
            const seriesId = pending?.seriesId ?? readRepeat(orderRecord)?.seriesId
            const following = clientDelete.data.scope === 'following' && !!seriesId
            const deletedRequests = following
              ? queue.requests.filter(
                  (item) =>
                    item.clientId === clientDelete.data.clientId &&
                    item.seriesId === seriesId &&
                    item.deliveryDate >= selectedDate,
                )
              : pending
                ? [pending]
                : []
            const deletedIds = new Set([
              clientDelete.data.requestId,
              ...deletedRequests.map((item) => item.id),
            ])
            if (following)
              for (const item of clientDatabase?.orders ?? []) {
                const draft = editableClientOrder.safeParse(item)
                if (
                  draft.success &&
                  draft.data.clientId === clientDelete.data.clientId &&
                  draft.data.status === 'Черновик' &&
                  draft.data.comment === 'Заявка отправлена клиентом через личный кабинет' &&
                  readRepeat(item)?.seriesId === seriesId &&
                  draft.data.date >= selectedDate
                )
                  deletedIds.add(draft.data.id)
              }
            const nextQueue = queue.requests.filter((item) => !deletedIds.has(item.id))
            await writeClientOrderQueue(nextQueue)
            const inbox = await readClientReturnQueue()
            let detached = false
            for (const r of inbox.requests) {
              if (
                r.clientId === clientDelete.data.clientId &&
                r.status === 'pending' &&
                r.linkedOrderId &&
                deletedIds.has(r.linkedOrderId)
              ) {
                delete r.linkedOrderId
                detached = true
              }
            }
            if (detached) await writeClientReturnQueue(inbox.requests)
            if (deletedIds.size) {
              const tombstones = await readClientOrderTombstones()
              await writeClientOrderTombstones([
                ...tombstones.tombstones.filter((item) => !deletedIds.has(item.id)),
                ...[...deletedIds].map((id) => ({
                  id,
                  clientId: clientDelete.data.clientId,
                  createdAt: new Date().toISOString(),
                })),
              ])
            }
            if (seriesId && following) {
              const schedule = await readClientOrderSeries()
              await writeClientOrderSeries(
                schedule.series
                  .map((series) =>
                    series.clientId === clientDelete.data.clientId && series.id === seriesId
                      ? {
                          ...series,
                          until: selectedDate ? shiftDate(selectedDate, -1) : series.until,
                        }
                      : series,
                  )
                  .filter((series) => series.until >= series.lastDate),
              )
            }
            if (clientDatabase) {
              await writeClientDatabase({
                ...clientDatabase,
                orders: clientDatabase.orders.filter(
                  (item) => !isRecord(item) || typeof item.id !== 'string' || !deletedIds.has(item.id),
                ),
              })
            }
            return { deleted: true, status: 200 }
          })
          if ('error' in deleted) {
            send(response, deleted.status, { error: deleted.error })
            return
          }
          send(response, 200, deleted)
          return
        }
        const parsed = acknowledgeRequest.safeParse(body)
        if (!parsed.success) {
          send(response, 400, { error: 'Не указан идентификатор заявки' })
          return
        }
        const acknowledged = await serialize(async () => {
          const queue = await readClientOrderQueue()
          const requests = queue.requests.filter(
            (item) =>
              item.id !== parsed.data.id ||
              (parsed.data.expected && JSON.stringify(parsed.data.expected) !== JSON.stringify(item)),
          )
          if (requests.length !== queue.requests.length) {
            const { draft, expected } = parsed.data
            if (
              draft &&
              expected &&
              draft.id === expected.id &&
              draft.clientId === expected.clientId &&
              draft.status === 'Черновик'
            ) {
              const data = await readClientDatabase(expected.clientId)
              if (data) {
                const old = data.orders.find((item) => item.id === draft.id)
                if (!old || old.status === 'Черновик')
                  await writeClientDatabase({
                    ...data,
                    orders: [draft, ...data.orders.filter((item) => item.id !== draft.id)],
                  })
              }
            }
            await writeClientOrderQueue(requests)
          }
          const tombstones = await readClientOrderTombstones()
          const remaining = tombstones.tombstones.filter(
            (item) => !!parsed.data.expected || item.id !== parsed.data.id,
          )
          if (remaining.length !== tombstones.tombstones.length)
            await writeClientOrderTombstones(remaining)
          return (
            requests.length !== queue.requests.length ||
            remaining.length !== tombstones.tombstones.length
          )
        })
        send(response, 200, { acknowledged })
        return
      }
      send(response, 405, { error: 'Метод не поддерживается' })
      return
    }
    if (pathname === '/api/client-returns') {
      if (request.method === 'GET') {
        const clientId = url.searchParams.get('clientId')
        const sessionId = url.searchParams.get('sessionId')
        if (clientId || sessionId) {
          const parsed = clientSessionRequest.safeParse({ clientId, sessionId })
          if (!parsed.success) {
            send(response, 400, { error: 'Не удалось проверить доступ клиента' })
            return
          }
          const requests = await serialize(async () => {
            const database = await readDatabase()
            const active = database.users.some(
              (user) =>
                user.role === 'user' &&
                user.clientId === parsed.data.clientId &&
                (user.sessionId ?? user.createdAt) === parsed.data.sessionId,
            )
            if (!active) return undefined
            const queue = await readClientReturnQueue()
            return queue.requests.filter((item) => item.clientId === parsed.data.clientId)
          })
          if (!requests) {
            send(response, 401, { error: 'Доступ клиента отозван' })
            return
          }
          send(response, 200, { requests })
          return
        }
        const queue = await serialize(readClientReturnQueue)
        send(response, 200, queue)
        return
      }
      if (request.method === 'POST') {
        let body: unknown
        try {
          body = await readBody(request, 64 * 1024)
        } catch {
          send(response, 400, { error: 'Некорректная заявка на возврат' })
          return
        }
        const parsed = ClientReturnSubmission.safeParse(body)
        if (!parsed.success) {
          send(response, 400, { error: 'Проверьте товары и количество в заявке на возврат' })
          return
        }
        const result = await serialize(async () => {
          const users = await readDatabase()
          const active = users.users.some(
            (user) =>
              user.role === 'user' &&
              user.clientId === parsed.data.clientId &&
              (user.sessionId ?? user.createdAt) === parsed.data.sessionId,
          )
          if (!active) return { error: 'Доступ клиента отозван', status: 401 }
          const database = await readClientDatabase(parsed.data.clientId)
          if (!database?.client)
            return { error: 'Карточка клиента ещё не синхронизирована', status: 409 }
          const queue = await readClientReturnQueue()
          if (parsed.data.linkedOrderId) {
            const orderQueue = await readClientOrderQueue()
            const linkedRequest = orderQueue.requests.some(
              (item) => item.id === parsed.data.linkedOrderId && item.clientId === parsed.data.clientId,
            )
            const linkedDraft = database.orders.some(
              (item) =>
                item.id === parsed.data.linkedOrderId &&
                item.clientId === parsed.data.clientId &&
                item.status === 'Черновик',
            )
            if (!linkedRequest && !linkedDraft)
              return {
                error: 'Выбранная заявка уже недоступна для привязки возврата',
                status: 409,
              }
          }
          const validation = validateClientReturn(database, parsed.data, queue.requests, moscowDay())
          if (!validation.valid) return { error: validation.error, status: validation.status }
          const request = ClientReturnRequest.parse({
            id: randomUUID(),
            clientId: parsed.data.clientId,
            orderId: parsed.data.orderId,
            ...(parsed.data.linkedOrderId ? { linkedOrderId: parsed.data.linkedOrderId } : {}),
            createdAt: new Date().toISOString(),
            items: parsed.data.items,
            reason: parsed.data.reason,
            resolution: parsed.data.resolution,
            comment: parsed.data.comment,
            status: 'pending',
          })
          queue.requests.push(request)
          await writeClientReturnQueue(queue.requests)
          return { request, status: 201 }
        })
        if ('error' in result) {
          send(response, result.status, { error: result.error })
          return
        }
        send(response, result.status, { request: result.request })
        return
      }
      if (request.method === 'PATCH') {
        let body: unknown
        try {
          body = await readBody(request)
        } catch {
          send(response, 400, { error: 'Некорректный запрос отказа' })
          return
        }
        const parsed = rejectClientReturnRequest.safeParse(body)
        if (!parsed.success) {
          send(response, 400, { error: 'Выберите причину отказа' })
          return
        }
        const rejected = await serialize(async () => {
          const queue = await readClientReturnQueue()
          const index = queue.requests.findIndex(
            (item) => item.id === parsed.data.id && item.status === 'pending',
          )
          if (index < 0) return false
          queue.requests[index] = {
            ...queue.requests[index],
            status: 'rejected',
            rejectionReason: parsed.data.reason,
          }
          await writeClientReturnQueue(queue.requests)
          return true
        })
        if (!rejected) {
          send(response, 409, { error: 'Заявка уже обработана или не найдена' })
          return
        }
        send(response, 200, { rejected })
        return
      }
      if (request.method === 'DELETE') {
        let body: unknown
        try {
          body = await readBody(request)
        } catch {
          send(response, 400, { error: 'Некорректный запрос обработки возврата' })
          return
        }
        const parsed = acknowledgeRequest.safeParse(body)
        if (!parsed.success) {
          send(response, 400, { error: 'Не указан идентификатор заявки на возврат' })
          return
        }
        const acknowledged = await serialize(async () => {
          const queue = await readClientReturnQueue()
          const requests = queue.requests.filter(
            (item) => item.id !== parsed.data.id || item.status !== 'pending',
          )
          if (requests.length !== queue.requests.length) await writeClientReturnQueue(requests)
          return requests.length !== queue.requests.length
        })
        send(response, 200, { acknowledged })
        return
      }
      send(response, 405, { error: 'Метод не поддерживается' })
      return
    }
    if (pathname === '/api/client-session') {
      if (request.method !== 'GET') {
        send(response, 405, { error: 'Метод не поддерживается' })
        return
      }
      const parsed = clientSessionRequest.safeParse({
        clientId: url.searchParams.get('clientId'),
        sessionId: url.searchParams.get('sessionId'),
      })
      if (!parsed.success) {
        send(response, 400, { error: 'Не удалось проверить доступ клиента' })
        return
      }
      const active = await serialize(async () => {
        const database = await readDatabase()
        return database.users.some(
          (user) =>
            user.role === 'user' &&
            user.clientId === parsed.data.clientId &&
            (user.sessionId ?? user.createdAt) === parsed.data.sessionId,
        )
      })
      send(response, 200, { active })
      return
    }
    if (pathname === '/api/client-data') {
      if (request.method === 'GET') {
        const parsed = clientSessionRequest.safeParse({
          clientId: url.searchParams.get('clientId'),
          sessionId: url.searchParams.get('sessionId'),
        })
        if (!parsed.success) {
          send(response, 400, { error: 'Не удалось загрузить историю клиента' })
          return
        }
        const history = await serialize(async () => {
          const users = await readDatabase()
          const active = users.users.some(
            (user) =>
              user.role === 'user' &&
              user.clientId === parsed.data.clientId &&
              (user.sessionId ?? user.createdAt) === parsed.data.sessionId,
          )
          if (!active) return undefined
          const database = await readClientDatabase(parsed.data.clientId)
          const orderQueue = await readClientOrderQueue()
          const returnQueue = await readClientReturnQueue()
          return {
            clientId: parsed.data.clientId,
            ...(database?.client
              ? {
                  client: {
                    id: database.client.id,
                    name: database.client.name,
                    outlet: database.client.outlet,
                    address: database.client.address,
                    addresses: database.client.addresses ?? [],
                    contact: database.client.contact,
                    phone: database.client.phone,
                    kind: database.client.kind,
                    portalCatalogCategories: database.client.portalCatalogCategories,
                    portalCatalogProductIds: database.client.portalCatalogProductIds,
                    exchange:
                      typeof database.client.exchange === 'boolean'
                        ? database.client.exchange
                        : undefined,
                    exchangeWindowDays:
                      database.client.exchangeWindowDays ?? DEFAULT_EXCHANGE_WINDOW_DAYS,
                    returnOptions: database.client.returnOptions ?? DEFAULT_CLIENT_RETURN_OPTIONS,
                  },
                }
              : {}),
            adminPhone: database?.adminPhone ?? '',
            minimumOrder: database?.minimumOrder ?? 0,
            deliveryDays: database?.deliveryDays ?? DEFAULT_DELIVERY_DAYS,
            creditBlocked: database?.creditBlocked,
            schedule: (await readClientOrderSeries()).series
              .filter((s) => s.clientId === parsed.data.clientId && !database?.creditBlocked)
              .map(({ lastDate, until, step, weekdays }) => ({ lastDate, until, step, weekdays })),
            discussions: (await threads()).filter(
              (m) =>
                m.clientId === parsed.data.clientId && database?.orders.some((o) => o.id === m.orderId),
            ),
            products: portalProducts(database),
            orders: (database?.orders ?? []).map((order) => {
              const clientOrder = { ...order }
              delete clientOrder.courier
              return customerDocument(clientOrder)
            }),
            returns: database?.returns.map(customerDocument) ?? [],
            requests: orderQueue.requests.filter((item) => item.clientId === parsed.data.clientId),
            returnRequests: returnQueue.requests.filter(
              (item) => item.clientId === parsed.data.clientId,
            ),
          }
        })
        if (!history) {
          send(response, 401, { error: 'Доступ клиента отозван' })
          return
        }
        send(response, 200, history)
        return
      }
      if (request.method !== 'PUT') {
        send(response, 405, { error: 'Метод не поддерживается' })
        return
      }
      let body: unknown
      try {
        body = await readBody(request, 64 * 1024 * 1024)
      } catch (error) {
        send(response, 400, {
          error: error instanceof Error ? error.message : 'Некорректная JSON-база клиента',
        })
        return
      }
      const parsed = clientData.safeParse(body)
      if (!parsed.success) {
        send(response, 400, { error: 'Неверный формат JSON-базы клиента' })
        return
      }
      const clientAccount = parsed.data.account
      const saved = await serialize(async () => {
        const database = await readDatabase()
        const account = database.users.find(
          (user): user is ClientAccount =>
            user.role === 'user' && user.clientId === parsed.data.clientId,
        )
        if (
          (account &&
            (!clientAccount ||
              account.login !== clientAccount.login ||
              account.password !== clientAccount.password ||
              account.sessionId !== clientAccount.sessionId)) ||
          (clientAccount &&
            database.users.some(
              (user) =>
                (user.role === 'admin' || user.clientId !== parsed.data.clientId) &&
                user.login.toLowerCase() === clientAccount.login.toLowerCase(),
            ))
        )
          return undefined
        const previous = await readClientDatabase(parsed.data.clientId)
        if (url.search && !account) return undefined
        if (
          url.searchParams.has('publish') &&
          previous?.publication &&
          previous.publication !== parsed.data.publication &&
          previous.publication !== parsed.data.expectedPublication
        ) {
          if (publicationContent(previous) === publicationContent(parsed.data)) return previous
          return {
            conflict: previous.publication,
            comparison:
              'В кабинете заявок ' +
              previous.orders.length +
              ', актов ' +
              previous.returns.length +
              '. На устройстве заявок ' +
              parsed.data.orders.length +
              ', актов ' +
              parsed.data.returns.length +
              '.',
          }
        }
        delete parsed.data.expectedPublication
        if (!url.searchParams.has('publish') && previous?.publication)
          parsed.data.publication = previous.publication
        if (url.searchParams.has('catalog')) {
          parsed.data.orders = previous?.orders ?? []
          parsed.data.returns = previous?.returns ?? []
        }
        const deleted = new Set(previous?.orders.filter((o) => o.invoiceDeleted).map((o) => o.id))
        for (const order of parsed.data.orders)
          if (deleted.has(order.id) && !order.invoiceRestored) order.invoiceDeleted = true
        // Publish the act and retire its request in the same Worker commit.
        const oldActs = new Set(previous?.returns.map((r) => r.id))
        const newActs = new Set(parsed.data.returns.filter((r) => !oldActs.has(r.id)).map((r) => r.id))
        const activeOrders = new Set(
          parsed.data.orders.filter((o) => o.status !== 'Отменён').map((o) => o.id),
        )
        const removedDrafts = new Set(
          previous?.orders
            .filter((o) => o.status === 'Черновик' && !activeOrders.has(o.id))
            .map((o) => o.id),
        )
        const removedInvoices = new Set(
          previous?.orders
            .filter((o) => o.status !== 'Черновик' && !activeOrders.has(o.id) && o.status !== 'Отменён')
            .map((o) => o.id),
        )
        if (newActs.size || removedDrafts.size || removedInvoices.size) {
          const inbox = await readClientReturnQueue()
          let changed = false
          const remaining = inbox.requests.filter((r) => {
            if (r.clientId !== parsed.data.clientId) return true
            if (removedInvoices.has(r.orderId)) {
              changed = true
              return false
            }
            if (newActs.has(r.id)) {
              if (r.status === 'rejected') return true
              changed = true
              return false
            }
            if (r.status === 'pending' && r.linkedOrderId && removedDrafts.has(r.linkedOrderId)) {
              delete r.linkedOrderId
              changed = true
            }
            return true
          })
          if (changed) await writeClientReturnQueue(remaining)
        }
        await writeClientDatabase(parsed.data)
        if (!account && clientAccount) {
          const users = database.users.filter(
            (user) => user.role !== 'user' || user.clientId !== parsed.data.clientId,
          )
          users.push(clientAccount)
          try {
            await writeDatabase({
              ...database,
              users,
              revokedLogins: (database.revokedLogins ?? []).filter(
                (login) => login !== clientAccount.login.toLowerCase(),
              ),
            })
          } catch (error) {
            if (previous) await writeClientDatabase(previous)
            else await deleteClientFile(parsed.data.clientId)
            throw error
          }
        }
        return parsed.data
      })
      if (!saved) {
        send(response, 409, { error: 'Учётная запись клиента изменилась или уже занята' })
        return
      }
      if ('conflict' in saved) {
        send(response, 409, {
          error: 'Данные отличаются. Откройте «Профиль → Копии → Диагностика»',
          conflict: saved.conflict,
          comparison: saved.comparison,
        })
        return
      }
      send(response, 200, saved)
      return
    }
    if (pathname !== '/api/users') {
      send(response, 404, { error: 'Маршрут не найден' })
      return
    }
    if (request.method === 'GET') {
      const database = await serialize(readDatabase)
      send(response, 200, database)
      return
    }
    if (request.method === 'PUT') {
      let body: unknown
      try {
        body = await readBody(request)
      } catch {
        send(response, 400, { error: 'Некорректный JSON пользователя' })
        return
      }
      const parsed = ClientAccount.safeParse(body)
      if (!parsed.success) {
        send(response, 400, { error: 'Неверный формат учётной записи клиента' })
        return
      }
      const saved = await serialize(async () => {
        const database = await readDatabase()
        if (
          database.users.some(
            (user) =>
              (user.role === 'admin' || user.clientId !== parsed.data.clientId) &&
              user.login.toLowerCase() === parsed.data.login.toLowerCase(),
          )
        )
          return undefined
        const previousAccount = database.users.find(
          (user): user is ClientAccount =>
            user.role === 'user' && user.clientId === parsed.data.clientId,
        )
        const previousClientDatabase = await readClientDatabase(parsed.data.clientId)
        const clientDatabase =
          previousClientDatabase ??
          ({
            clientId: parsed.data.clientId,
            account: parsed.data,
            orders: [],
            returns: [],
          } satisfies ClientData)
        await writeClientDatabase({ ...clientDatabase, account: parsed.data })
        const users = database.users.filter(
          (user) => user.role !== 'user' || user.clientId !== parsed.data.clientId,
        )
        users.push(parsed.data)
        const revokedLogins = new Set(database.revokedLogins ?? [])
        if (previousAccount && previousAccount.login !== parsed.data.login)
          revokedLogins.add(previousAccount.login.toLowerCase())
        revokedLogins.delete(parsed.data.login.toLowerCase())
        try {
          await writeDatabase({ ...database, users, revokedLogins: [...revokedLogins] })
        } catch (error) {
          if (previousClientDatabase) await writeClientDatabase(previousClientDatabase)
          else await deleteClientFile(parsed.data.clientId)
          throw error
        }
        return parsed.data
      })
      if (!saved) {
        send(response, 409, { error: 'Такой логин уже используется другим клиентом' })
        return
      }
      send(response, 200, saved)
      return
    }
    if (request.method === 'DELETE') {
      let body: unknown
      try {
        body = await readBody(request)
      } catch {
        send(response, 400, { error: 'Некорректный запрос на удаление пользователя' })
        return
      }
      const parsed = deleteRequest.safeParse(body)
      if (!parsed.success) {
        send(response, 400, { error: 'Не указан клиент для удаления учётной записи' })
        return
      }
      const removed = await serialize(async () => {
        const database = await readDatabase()
        const clientDatabase = await readClientDatabase(parsed.data.clientId)
        const removedAccount = database.users.find(
          (user): user is ClientAccount =>
            user.role === 'user' && user.clientId === parsed.data.clientId,
        )
        const users = database.users.filter(
          (user) => user.role !== 'user' || user.clientId !== parsed.data.clientId,
        )
        const conversations = await threads()
        if (conversations.some((r) => r.clientId === parsed.data.clientId))
          await writeJson(
            'discussions.json',
            conversations.filter((r) => r.clientId !== parsed.data.clientId),
          )
        if (removedAccount) {
          const revokedLogins = new Set(database.revokedLogins ?? [])
          revokedLogins.add(removedAccount.login.toLowerCase())
          await writeDatabase({ ...database, users, revokedLogins: [...revokedLogins] })
        }
        const orderQueue = await readClientOrderQueue()
        const schedule = await readClientOrderSeries()
        const remainingSeries = schedule.series.filter((s) => s.clientId !== parsed.data.clientId)
        if (remainingSeries.length !== schedule.series.length)
          await writeClientOrderSeries(remainingSeries)
        if (!parsed.data.preserveData) {
          const queue = await readClientReturnQueue()
          if (queue.requests.some((r) => r.clientId === parsed.data.clientId))
            await writeClientReturnQueue(
              queue.requests.filter((r) => r.clientId !== parsed.data.clientId),
            )
        }
        const removedRequests = orderQueue.requests.filter(
          (request) => request.clientId === parsed.data.clientId,
        )
        await writeClientOrderQueue(
          orderQueue.requests.filter((request) => request.clientId !== parsed.data.clientId),
        )
        if (removedRequests.length) {
          const tombstones = await readClientOrderTombstones()
          await writeClientOrderTombstones([
            ...tombstones.tombstones,
            ...removedRequests.map((request) => ({
              id: request.id,
              clientId: request.clientId,
              createdAt: new Date().toISOString(),
            })),
          ])
        }
        try {
          if (parsed.data.preserveData && clientDatabase) {
            const retained = {
              ...clientDatabase,
              orders: clientDatabase.orders.filter(
                (order) =>
                  order.status !== 'Черновик' ||
                  order.comment !== 'Заявка отправлена клиентом через личный кабинет',
              ),
            }
            delete retained.account
            await writeClientDatabase(retained)
          } else {
            await deleteClientFile(parsed.data.clientId)
          }
        } catch (error) {
          if (users.length !== database.users.length) await writeDatabase(database)
          throw error
        }
        return clientDatabase
      })
      send(response, 200, { database: removed ?? null })
      return
    }
    send(response, 405, { error: 'Метод не поддерживается' })
  }

  return { handle, send, expandClientOrderSeries }
}

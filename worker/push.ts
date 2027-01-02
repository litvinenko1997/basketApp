import { money } from '../src/shared/lib/money'
import { balance } from '../src/entities/orders/balance'
import { shipmentDay } from '../src/entities/orders/shipmentDay'
import { dueDate } from '../src/entities/orders/dueDate'
import { buildPushPayload, type VapidKeys } from '@block65/webcrypto-web-push'
import { Buffer } from 'node:buffer'
import { z } from 'zod'
import { seal, unseal } from './vault'
import { visitQueue } from '../src/entities/clients/visitQueue'
import { DEFAULT_DELIVERY_DAYS } from '../src/shared/lib/deliverySchedule'
import { orderDeliveryDate } from '../src/shared/lib/orderDeliveryDate'
import { DeliveryDays } from '../src/types/Settings'
import type { Client } from '../src/types/Client'
import type { Order } from '../src/types/Order'
import type { Storage } from './index'

const sub = z.object({
  endpoint: z
    .string()
    .max(4096)
    .url()
    .refine((value) => {
      const url = new URL(value)
      return (
        url.protocol === 'https:' &&
        !url.username &&
        !url.password &&
        !url.port &&
        /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[\w-]+\.)*push\.apple\.com|(?:[\w-]+\.)+notify\.windows\.com|push\.services\.mozilla\.com|push\.yandex\.ru|push\.yandex\.net)$/.test(
          url.hostname,
        )
      )
    }),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({ auth: z.string().regex(/^[\w-]{22}$/), p256dh: z.string().regex(/^[\w-]{87}$/) }),
})
const local = (t: number) => new Date(t + 10800000).toISOString()
const admin = 'admin'
export class Push {
  constructor(
    private storage: Storage,
    private secret: string,
    private origin: string,
  ) {
    this.run('CREATE TABLE IF NOT EXISTS push_config(k TEXT PRIMARY KEY,v TEXT)')
    this.run(
      'CREATE TABLE IF NOT EXISTS devices(endpoint TEXT PRIMARY KEY,owner TEXT,subscription TEXT)',
    )
    this.run(
      'CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY,endpoint TEXT,body TEXT,route TEXT,expires INTEGER,tries INTEGER DEFAULT 0,at INTEGER)',
    )
  }
  private run(q: string, ...params: (string | number)[]) {
    return Array.from(this.storage.sql.exec(q, ...params))
  }
  private get(key: string) {
    return this.run('SELECT v FROM push_config WHERE k=?', key)[0]?.v
  }
  private set(key: string, value: string) {
    this.run('INSERT OR REPLACE INTO push_config VALUES(?,?)', key, value)
  }
  private async keys(): Promise<VapidKeys> {
    const saved = this.get('vapid')
    if (saved) return JSON.parse(await unseal(this.secret, saved))
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
      'sign',
      'verify',
    ])
    const keys = {
      subject: this.origin,
      publicKey: Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url'),
      privateKey: (await crypto.subtle.exportKey('jwk', pair.privateKey)).d!,
    }
    this.set('vapid', await seal(this.secret, JSON.stringify(keys)))
    return keys
  }
  private drop(endpoint: string) {
    this.run('DELETE FROM devices WHERE endpoint=?', endpoint)
    this.run('DELETE FROM jobs WHERE endpoint=?', endpoint)
  }
  revoke(owner: string) {
    for (const row of this.run('SELECT endpoint FROM devices WHERE owner=?', owner))
      this.drop(row.endpoint)
  }
  async register(method: string, owner: string, input: Record<string, unknown>) {
    if (method === 'GET') return Response.json({ publicKey: (await this.keys()).publicKey })
    if (method === 'PUT' && owner === admin) {
      if (!Array.isArray(input.clients) || !Array.isArray(input.orders))
        return new Response(null, { status: 400 })
      this.set('visits', JSON.stringify(input))
      await this.schedule()
      return Response.json({ ok: true })
    }
    const parsed = sub.safeParse(input.subscription)
    if (!parsed.success)
      return Response.json({ error: 'Браузер выдал неподдерживаемый адрес push.' }, { status: 400 })
    const endpoint = parsed.data.endpoint
    const existing = this.run('SELECT * FROM devices WHERE endpoint=?', endpoint)[0]
    if (existing && JSON.parse(existing.subscription).keys.auth !== parsed.data.keys.auth)
      return new Response(null, { status: 403 })
    if (method === 'DELETE') {
      if (existing?.owner === owner) this.drop(endpoint)
    } else if (method === 'POST') {
      if (existing?.owner !== owner) {
        if (this.run('SELECT endpoint FROM devices WHERE owner=?', owner).length >= 12)
          return Response.json({ error: 'Уже подключено 12 устройств.' }, { status: 409 })
        this.drop(endpoint)
      }
      this.run(
        'INSERT OR REPLACE INTO devices VALUES(?,?,?)',
        endpoint,
        owner,
        JSON.stringify(parsed.data),
      )
      if (input.test === true) this.enqueue(owner, 'Уведомления включены.', '#/profile', 300, endpoint)
    } else return new Response(null, { status: 405 })
    await this.schedule()
    return Response.json({ ok: true })
  }
  private enqueue(owner: string, body: string, route: string, ttl = 3600, endpoint = '') {
    const now = Date.now()
    this.run(
      "INSERT INTO jobs(endpoint,body,route,expires,at) SELECT endpoint,?,?,?,? FROM devices WHERE owner=? AND (?='' OR endpoint=?)",
      body.slice(0, 400),
      route,
      now + ttl * 1000,
      now,
      owner,
      endpoint,
      endpoint,
    )
  }
  async changed(
    path: string,
    method: string,
    input: Record<string, string>,
    old: string,
    next: string,
    context: {
      account?: {
        clientId: string
        client?: { name: string }
        orders: Array<{ id: string; number: string }>
      }
      request?: {
        id?: string
        orderId?: string
        deliveryDate?: string
        resolution?: string
        reason?: string
        items?: unknown[]
      }
    } = {},
  ) {
    const id = input.clientId
    if (!id || typeof id !== 'string') return
    const owner = 'user:' + id
    if (path === '/api/users') {
      this.revoke(owner)
      this.run(
        'DELETE FROM push_config WHERE k IN (?,?,?)',
        'dates:' + id,
        'deliveryDays:' + id,
        'due:' + id,
      )
      this.run('DELETE FROM push_config WHERE k=?', 'debtInfo:' + id)
      return
    }
    if (path !== '/api/client-data' && !this.run('SELECT 1 FROM devices LIMIT 1').length) return
    const account = context.account?.clientId === id ? context.account : undefined
    const name = account?.client?.name
    const request = context.request
    const orderId = request?.orderId ?? input.orderId
    const number = account?.orders?.find((o) => o.id === orderId)?.number
    const reference = number ? ' № ' + number : ''
    const message = (title: string, ...details: (string | undefined)[]) =>
      [title, ...details].filter(Boolean).join('\n')
    if (path === '/api/discussion') {
      const toAdmin = input.answer ? input.kind === 'replace' : input.kind === 'change'
      const title = input.answer
        ? (input.kind === 'replace' ? 'Замена' : 'Правка') +
          (input.answer === 'yes' ? ' согласована' : ' отклонена')
        : input.kind === 'near'
          ? 'Доставка приближается'
          : toAdmin
            ? 'Клиент просит изменить заказ'
            : 'Предложена замена товара'
      this.enqueue(
        toAdmin ? admin : owner,
        message(title + reference, toAdmin ? name : undefined, input.text),
        toAdmin ? '#/orders/' + encodeURIComponent(input.orderId) : '#/orders',
      )
    }
    if (path === '/api/client-orders' || path === '/api/client-returns') {
      const ret = path.endsWith('returns')
      const decision = ret && (method === 'PATCH' || method === 'DELETE')
      const requestId = request?.id ?? input.requestId
      const suffix = ret
        ? reference
          ? ' по накладной' + reference
          : ''
        : requestId
          ? ' № З-' + requestId.slice(0, 6).toUpperCase()
          : ''
      const title = decision
        ? method === 'PATCH'
          ? 'Возврат отклонён'
          : 'Возврат принят'
        : ret
          ? 'Новая заявка на возврат'
          : method === 'POST'
            ? 'Новая заявка'
            : method === 'PUT'
              ? 'Клиент изменил заявку'
              : 'Клиент удалил заявку'
      const clientTitle = decision
        ? title
        : ret
          ? 'Запрос на возврат отправлен'
          : method === 'POST'
            ? 'Заявка отправлена'
            : method === 'PUT'
              ? 'Заявка изменена'
              : 'Заявка удалена'
      const details = ret
        ? [
            request?.resolution,
            method === 'PATCH' && input.reason ? 'Причина отказа · ' + input.reason : request?.reason,
            request?.items?.length ? 'Позиций · ' + request.items.length : undefined,
          ]
            .filter(Boolean)
            .join(' · ')
        : [
            request?.deliveryDate
              ? 'Доставка ' + request.deliveryDate.split('-').reverse().join('.')
              : undefined,
            request?.items?.length ? 'Позиций · ' + request.items.length : undefined,
            input.scope === 'following' ? 'Включая следующие заявки серии' : undefined,
          ]
            .filter(Boolean)
            .join(' · ')
      const route = ret ? '#/returns' : '#/orders'
      this.enqueue(admin, message(title + suffix, name, details), route)
      this.enqueue(owner, message(clientTitle + suffix, details), route)
    }
    if (next && path === '/api/client-data') {
      const before: Order[] = old ? JSON.parse(old).orders : []
      const database = JSON.parse(next) as {
        client?: { name: string }
        deliveryDays?: unknown
        orders: Order[]
      }
      const orders = database.orders
      const debts = orders
        .filter((o) => o.date && Number.isFinite(o.days) && shipmentDay(o) && balance(o) > 0)
        .sort((a, b) => dueDate(a).localeCompare(dueDate(b)))
      this.set('due:' + id, debts.length ? dueDate(debts[0]) : '')
      this.set(
        'debtInfo:' + id,
        debts.length
          ? 'Заказ № ' + debts[0].number + ' · осталось оплатить ' + money(balance(debts[0]))
          : '',
      )
      const deliveryDays = DeliveryDays.safeParse(database.deliveryDays)
      this.set(
        'deliveryDays:' + id,
        JSON.stringify(deliveryDays.success ? deliveryDays.data : DEFAULT_DELIVERY_DAYS),
      )
      this.set(
        'dates:' + id,
        JSON.stringify(
          orders
            .filter((o) => o.status !== 'Отменён' && o.date >= local(Date.now()).slice(0, 10))
            .map((o) => o.date),
        ),
      )
      const prev = new Map(before.map((o) => [o.id, o]))
      const changes: string[] = []
      const formerReturns = new Map<string, string>(
        (old ? (JSON.parse(old).returns ?? []) : []).map((r: { id: string; deliveryMode: string }) => [
          r.id,
          r.deliveryMode,
        ]),
      )
      for (const r of JSON.parse(next).returns ?? []) {
        if (old && !formerReturns.has(r.id)) {
          const title = 'Оформлен возврат № ' + r.number
          const details = [r.resolution, typeof r.total === 'number' ? money(r.total) : '']
            .filter(Boolean)
            .join(' · ')
          this.enqueue(owner, message(title, details), '#/returns')
          this.enqueue(admin, message(title, database.client?.name, details), '#/returns')
        } else if (
          r.deliveryMode === 'delivered' &&
          formerReturns.has(r.id) &&
          formerReturns.get(r.id) !== 'delivered'
        ) {
          this.enqueue(owner, 'Возврат № ' + r.number + ' доставлен', '#/returns')
          this.enqueue(
            admin,
            message('Возврат № ' + r.number + ' доставлен', database.client?.name),
            '#/returns',
          )
        }
      }
      for (const o of orders) {
        const p = prev.get(o.id)
        const label = 'Заказ № ' + o.number
        if (o.invoiceDeleted && !p?.invoiceDeleted && p) changes.push('Удалена накладная № ' + o.number)
        else if (p?.invoiceDeleted && !o.invoiceDeleted)
          changes.push('Восстановлена накладная № ' + o.number)
        else if ((p && p.status !== o.status) || (!p && o.status !== 'Черновик' && !!old))
          changes.push(
            message(
              label + ' · ' + o.status,
              o.status === 'Отменён'
                ? o.cancellationReason
                : 'Доставка ' + o.date.split('-').reverse().join('.'),
              o.paid ? 'Оплачено ' + money(o.paid) : undefined,
            ),
          )
        else if (p && p.paid !== o.paid) changes.push(label + ' · оплачено ' + money(o.paid))
        else if (p && p.date !== o.date)
          changes.push(label + ' · доставка перенесена на ' + o.date.split('-').reverse().join('.'))
      }
      const ids = new Set(orders.map((o) => o.id))
      for (const o of before) if (!ids.has(o.id)) changes.push('Удалён заказ № ' + o.number)
      if (changes.length) {
        const msg =
          changes.slice(0, 3).join('\n') +
          (changes.length > 3 ? '\nЕщё изменений · ' + (changes.length - 3) : '')
        this.enqueue(owner, msg, '#/orders')
        const [title, ...lines] = msg.split('\n')
        this.enqueue(admin, message(title, database.client?.name, ...lines), '#/orders')
      }
    }
    await this.schedule()
  }
  private visits(date: string) {
    if (!this.run("SELECT 1 FROM devices WHERE owner='admin' LIMIT 1").length) return []
    const plan = JSON.parse(this.get('visits') || '{"clients":[],"orders":[]}') as {
      clients: Client[]
      orders: Order[]
    }
    return visitQueue(plan.clients, plan.orders, date)
  }
  seriesDue() {
    const at = Number(this.get('seriesAlarm'))
    return at > 0 && at <= Date.now()
  }
  async scheduleSeries(active: boolean) {
    const next = active ? Date.parse(local(Date.now()).slice(0, 10) + 'T00:00:00+03:00') + 86400000 : 0
    if (this.get('seriesAlarm') === String(next)) return
    this.set('seriesAlarm', String(next))
    await this.schedule()
  }
  private async schedule() {
    const now = Date.now(),
      date = local(now).slice(0, 10)
    let next = Number(this.run('SELECT MIN(at) AS t FROM jobs')[0]?.t) || Infinity
    if (this.run('SELECT 1 FROM devices LIMIT 1').length) {
      const start = Date.parse(date + 'T00:00:00+03:00')
      next = Math.min(next, start + 86400000)
      const tick = Number(this.get('tick') || now - 1)
      if (!this.get('tick')) this.set('tick', String(tick))
      for (const at of [
        start + 17 * 3600000,
        ...this.visits(date).map((row) => Date.parse(date + 'T' + row.time + ':00+03:00')),
      ]) {
        if (at > tick && at > now - 60000) next = Math.min(next, at)
      }
    }
    const series = Number(this.get('seriesAlarm'))
    if (series > 0) next = Math.min(next, series)
    if (Number.isFinite(next)) await this.storage.setAlarm?.(Math.max(now + 100, next))
  }
  async alarm(covered: () => Promise<Map<string, Set<string>>>) {
    const now = Date.now(),
      date = local(now).slice(0, 10),
      last = Number(this.get('tick') || 0)
    const due = (time: string, limit: number) => {
      const at = Date.parse(date + 'T' + time + ':00+03:00')
      return at > last && at <= now && now - at < limit
    }
    if (due('17:00', 3600000)) {
      const placed = await covered().catch(() => new Map<string, Set<string>>())
      for (const { owner } of this.run("SELECT DISTINCT owner FROM devices WHERE owner!='admin'")) {
        const clientId = owner.slice(5)
        const deadline = this.get('due:' + clientId)
        if (deadline && deadline <= date)
          this.enqueue(
            owner,
            this.get('debtInfo:' + clientId) || 'Наступил срок оплаты поставки',
            '#/orders',
          )
        const savedDays = DeliveryDays.safeParse(
          JSON.parse(this.get('deliveryDays:' + clientId) || 'null'),
        )
        const target = orderDeliveryDate(
          new Date(now),
          savedDays.success ? savedDays.data : DEFAULT_DELIVERY_DAYS,
        )
        const hasOrder =
          placed.get(clientId)?.has(target) ||
          JSON.parse(this.get('dates:' + clientId) || '[]').includes(target)
        if (!hasOrder)
          this.enqueue(
            owner,
            'Сделайте заказ до 18:00 мск\nДоставка ' + target.split('-').reverse().join('.'),
            '#/catalog',
            Math.max(1, Math.floor((Date.parse(date + 'T18:00:00+03:00') - now) / 1000)),
          )
      }
    }
    const visits = this.visits(date).filter((r) => due(r.time, 900000))
    if (visits.length)
      this.enqueue(
        admin,
        visits
          .slice(0, 4)
          .map((r) => r.time + ' · ' + r.reason + ' · ' + r.client.name)
          .join('\n') + (visits.length > 4 ? '\nВсего контактов · ' + visits.length : ''),
        '#/clients',
        900,
      )
    this.set('tick', String(now))
    this.run('DELETE FROM jobs WHERE expires<=?', now)
    const batch = this.run(
      'SELECT jobs.*,devices.subscription FROM jobs JOIN devices USING(endpoint) WHERE at<=? ORDER BY id LIMIT 12',
      now,
    )
    if (batch.length) {
      const keys = await this.keys()
      for (let i = 0; i < batch.length; i += 4)
        await Promise.all(
          batch.slice(i, i + 4).map(async (job) => {
            try {
              const payload = await buildPushPayload(
                {
                  data: { body: job.body, route: job.route },
                  options: {
                    ttl: Math.max(1, Math.floor((Number(job.expires) - Date.now()) / 1000)),
                    urgency: 'high',
                  },
                },
                JSON.parse(job.subscription),
                keys,
              )
              const response = await fetch(job.endpoint, {
                ...payload,
                redirect: 'manual',
                signal: AbortSignal.timeout(6000),
              })
              if (response.status === 410 || response.status === 404) this.drop(job.endpoint)
              if (response.status === 429 || response.status >= 500) throw Error()
            } catch {
              if (Number(job.tries) < 3) {
                this.run(
                  'UPDATE jobs SET tries=tries+1,at=? WHERE id=?',
                  Date.now() + 30000 * 2 ** Number(job.tries),
                  job.id,
                )
                return
              }
            }
            this.run('DELETE FROM jobs WHERE id=?', job.id)
          }),
        )
    }
    await this.schedule()
  }
}

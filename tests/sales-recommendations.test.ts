import { expect, test } from 'vitest'
import { analyticsScope } from '@/entities/analytics/analyticsScope'
import { emptyFilters } from '@/entities/analytics/emptyFilters'
import { salesReport } from '@/entities/analytics/salesReport'
import { makePeriod } from '@/shared/lib/makePeriod'
import { day } from '@/shared/lib/day'
import { snapshotLine } from '@/entities/orders/snapshotLine'
import { Client } from '@/types/Client'
import { Order } from '@/types/Order'
import { Product } from '@/types/Product'
import { Settings } from '@/types/Settings'
import { profile } from '@/shared/db/profile'

test('Предложения включают непокупавшиеся и устаревшие товары и позволяют восстановить скрытые', () => {
  const today = day()
  const client = Client.parse({
    id: 'recommend-client',
    name: 'Клиент',
    localityType: 'Город',
    locality: 'Город',
    street: 'Улица',
    house: '1',
    address: 'Город, улица, 1',
    contact: 'Имя',
    phone: '00000000',
    outlet: 'Точка',
    kind: 'Магазин',
    district: '',
    days: 0,
    schedule: 'Пн',
    gps: '',
    photo: '',
    inn: '',
    notes: '',
    created: today,
  })
  const oldProduct = Product.parse({ ...productTemplate, id: 'old', name: 'Старый товар', sku: 'OLD' })
  const recentProduct = Product.parse({
    ...productTemplate,
    id: 'recent',
    name: 'Недавно заказанный',
    sku: 'RECENT',
  })
  const neverProduct = Product.parse({
    ...productTemplate,
    id: 'never',
    name: 'Новый товар',
    sku: 'NEW',
  })
  const orderFor = (item: Product, id: string, date: string) =>
    Order.parse({
      ...orderTemplate,
      id,
      number: id,
      date,
      created: date + 'T12:00:00.000Z',
      createdOn: date,
      shippedOn: date,
      clientId: client.id,
      lines: [{ ...snapshotLine(item, 1), tracked: true }],
      total: item.price,
      paid: item.price,
    })
  const data = {
    clients: [client],
    orders: [
      orderFor(oldProduct, 'old-order', day(-20)),
      orderFor(recentProduct, 'recent-order', day(-3)),
    ],
    products: [oldProduct, recentProduct, neverProduct],
    returns: [],
    settings: Settings.parse({ ...profile, productInactivityDays: 14 }),
    syncLogs: [],
    today,
    online: true,
  }
  const scope = analyticsScope(data, makePeriod('Всё время', today), emptyFilters)
  const recommendations = salesReport(scope, 'Что предложить')
  expect(recommendations.rows.map((row) => row.title).sort()).toEqual([
    'Новый товар',
    'Старый товар',
  ])
  expect(recommendations.rows.find((row) => row.id === 'old')?.group).toBe('Давно не брали')
  expect(recommendations.rows.find((row) => row.id === 'never')?.group).toBe('Не заказывали')

  const hiddenClient = Client.parse({ ...client, excludedSuggestionProductIds: ['never'] })
  const hiddenScope = analyticsScope(
    { ...data, clients: [hiddenClient] },
    makePeriod('Всё время', today),
    emptyFilters,
  )
  expect(salesReport(hiddenScope, 'Что предложить').rows.map((row) => row.id)).toEqual(['old'])
  expect(salesReport(hiddenScope, 'Скрытые товары').rows.map((row) => row.id)).toEqual(['never'])
})

const productTemplate = {
  id: 'template',
  sku: '',
  name: 'Товар',
  category: 'Продукты',
  price: 100,
  vat: 0,
  pack: 1,
  stock: 10,
  unit: 'шт.',
  active: true,
  photo: '',
}

const orderTemplate = {
  id: 'template',
  number: '0',
  date: day(),
  created: new Date().toISOString(),
  createdOn: day(),
  shippedOn: day(),
  clientId: 'client',
  buyer: { name: 'Клиент', outlet: 'Точка', address: 'Адрес', phone: '00000000', inn: '' },
  seller: profile,
  days: 0,
  status: 'Отгружен' as const,
  lines: [],
  discount: 0,
  total: 0,
  paid: 0,
  comment: '',
}

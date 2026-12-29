import { test, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { amountInWords } from '@/features/pdf/invoice/amountInWords'
import { invoiceTotals } from '@/features/pdf/invoice/invoiceTotals'
import { invoiceTerms } from '@/features/pdf/invoice/invoiceTerms'
import { invoiceNotes } from '@/features/pdf/invoice/invoiceNotes'
import { invoiceGroups } from '@/features/pdf/invoice/invoiceGroups'
import { invoiceText } from '@/features/orders/invoiceText'
import { relatedActs } from '@/features/pdf/invoice/relatedActs'
import { netRevenue } from '@/entities/metrics/netRevenue'
import { buildInvoicePdf } from '@/features/pdf/buildInvoicePdf'
import { profile } from '@/shared/db/profile'
import type { PdfInput } from '@/types/PdfInput'
import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
vi.mock('@/features/pdf/loadPdfFont', () => ({
  loadPdfFont: async (url: string) =>
    readFileSync(
      'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans' + (url.includes('Bold') ? '-Bold' : '') + '.ttf',
      'base64',
    ),
}))
const seller = {
  ...profile,
  agent: 'Представитель',
  company: 'Поставщик',
  position: 'Торговый представитель',
  details: 'Банк и счёт',
  commission: 5,
}
const buyer = {
  name: 'Магазин',
  contact: 'Виктор',
  inn: '',
  address: 'Адрес',
  outlet: 'Магазин',
  phone: '00000000',
}
const line = {
  name: 'Хлеб нарезной',
  sku: 'Х-01',
  qty: 10,
  unit: 'шт.',
  priceAtOrder: 10,
  lineTotal: 90,
  vat: 10,
  discount: 10,
  pack: 1,
  productId: 'bread',
}
const o: Order = {
  id: 'a',
  number: 'А-01',
  clientId: 'c',
  created: '2026-07-01T10:00:00.000Z',
  createdOn: '2026-07-01',
  date: '2026-07-05',
  shippedOn: '2026-07-02',
  total: 90,
  lines: [line],
  seller,
  buyer,
  status: 'Частично оплачен',
  term: 'Отсрочка',
  days: 7,
  discount: 10,
  comment: 'Проверить при приёмке',
  paid: 50,
  paymentChanges: [
    { date: '2026-07-01', at: '2026-07-01T11:00:00.000Z', before: 0, after: 20 },
    { date: '2026-07-03', at: '2026-07-03T11:00:00.000Z', before: 20, after: 50 },
  ],
}
const input: PdfInput = {
  kind: 'order',
  title: 'Товарная накладная',
  date: '2026-07-02',
  number: o.number,
  seller,
  buyer,
  total: o.total,
  order: o,
}
const act: ReturnRecord = {
  id: 'r',
  clientId: 'c',
  orderId: o.id,
  number: 'В-1',
  lines: [{ ...line, sourceId: o.id, qty: 5, lineTotal: 45 }],
  date: '2026-07-04',
  resolution: 'Возврат денег',
  total: 45,
  comment: '',
  seller,
  buyer,
  reason: 'Брак',
  photo: '',
}
test('Денежные суммы и окончания', () => {
  expect(amountInWords(0)).toBe('Ноль рублей 00 копеек')
  expect(amountInWords(2021.02)).toBe('Две тысячи двадцать один рубль 02 копейки')
  expect(amountInWords(1100012.11)).toBe('Один миллион сто тысяч двенадцать рублей 11 копеек')
})
test('Отмеченный акт возврата отображается в накладной новой заявки', async () => {
  const order: Order = { ...o, id: 'new', number: 'З-02', includedReturnIds: [act.id] }
  const value: PdfInput = { ...input, order, acts: await relatedActs([order], [act]) }
  const notes = invoiceNotes(value, invoiceGroups(value)).flat().join(' ')
  expect(notes).toContain('Приложён акт № В-1')
})
test('Возвращённые позиции и разовый зачёт видны в итогах текущей накладной', async () => {
  const order: Order = {
    ...o,
    id: 'new',
    number: 'З-02',
    paid: 0,
    returnCredit: 45,
    includedReturnIds: [act.id],
  }
  const linked = { ...act, settlementOrderId: order.id, deliveryMode: 'nextOrder' as const }
  const value: PdfInput = {
    ...input,
    order,
    relatedReturns: [linked],
    acts: await relatedActs([order], [linked]),
  }
  const groups = invoiceGroups(value)
  expect(groups[1].caption).toContain('Возврат по акту № В-1')
  expect(groups[1].lines[0].lineTotal).toBe(-45)
  expect(invoiceTotals(value).items).toContainEqual({
    label: 'Зачёт возвратов по актам',
    amount: -45,
  })
  expect(invoiceTotals(value).result).toEqual({ label: 'К оплате', amount: 45 })
  expect(invoiceNotes(value, groups).flat().join(' ')).toContain('Приложён акт № В-1')
})
test('Реквизиты, скидка, зачёт, долг и дата отгрузки совпадают в документах', () => {
  const value: PdfInput = {
    ...input,
    order: {
      ...o,
      total: 85,
      adjustment: 5,
      refunded: 8,
      transfers: [{ id: 'p', number: 'П-1', amount: 12 }],
    },
    total: 85,
  }
  expect(invoiceTerms(value)).toContainEqual(['Срок оплаты', '09.07.2026'])
  expect(invoiceTotals(value).items.map((v) => v.amount)).toEqual([100, -10, -5, 85, -8, -12, -50])
  expect(invoiceTotals(value).result).toEqual({ label: 'К оплате', amount: 15 })
  const text = invoiceText(value.order)
  expect(text).toContain('Долг 15 ₽ до 09.07.2026')
  expect(text).toContain('02.07.2026')
  expect(text).not.toContain('05.07.2026')
  expect(invoiceNotes(value, invoiceGroups(value)).flat().join(' ')).toContain('П-1')
  expect(
    invoiceGroups({
      kind: 'return',
      title: 'Акт',
      record: act,
      date: act.date,
      buyer,
      seller,
      total: 45,
      number: 'В-1',
      sources: [o],
    })[0].caption,
  ).toContain('А-01 от 02.07.2026')
})
test('Долг не создаёт доход. Аванс, доплата, скидки, возврат частично оплаченного товара и обмен учитываются однократно', () => {
  const p = { mode: 'Период', from: '2026-07-01', to: '2026-07-06' }
  expect(netRevenue([{ ...o, shippedOn: null }], [act], p).revenue).toBe(0)
  expect(netRevenue([o], [act], p).revenue).toBe(50)
  expect(netRevenue([o], [act], p, true).entries.map((e) => [e.date, e.amount])).toEqual([
    ['2026-07-02', 20],
    ['2026-07-03', 30],
    ['2026-07-04', -5],
  ])
  expect(
    netRevenue([o], [{ ...act, resolution: 'Обмен' }], p, true).entries.map((e) => [
      e.date,
      e.amount,
    ]),
  ).toEqual([
    ['2026-07-02', 20],
    ['2026-07-03', 30],
    ['2026-07-04', -5],
  ])
  expect(netRevenue([o], [{ ...act, resolution: 'Скидка', credit: 5 }], p, true).revenue).toBe(50)
  expect(netRevenue([{ ...o, paid: 0, paymentChanges: [] }], [act], p, true).revenue).toBe(0)
  expect(netRevenue([o], [act], { ...p, from: '2026-07-03', to: '2026-07-03' }, true).revenue).toBe(30)
})
test('Встроенные шрифты, кириллица и многостраничный PDF', async () => {
  const data = Buffer.from(await buildInvoicePdf(input), 'base64').toString('latin1')
  expect(data.startsWith('%PDF-')).toBe(true)
  expect(data.match(/\/Type \/Page\b/g)).toHaveLength(1)
  expect(data.match(/\/FontFile2\b/g)).toHaveLength(2)
  const many = Array.from({ length: 42 }, (_, i) => ({
    ...line,
    sku: 'Х-' + i,
    name: 'Длинное русское наименование товара '.repeat(2),
  }))
  const multi = Buffer.from(
    await buildInvoicePdf({
      ...input,
      kind: 'order',
      order: { ...o, lines: many, total: 3780 },
      total: 3780,
    }),
    'base64',
  ).toString('latin1')
  expect(multi.match(/\/Type \/Page\b/g)!.length).toBeGreaterThan(2)
})

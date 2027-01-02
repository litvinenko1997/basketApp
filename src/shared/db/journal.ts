import type { Backup } from '@/types/Backup'
import type { Removal } from '@/types/Removal'
export type JournalRow = {
  id: string
  time: number
  subject: string
  title: string
  description: string
}
export type Trash = {
  id: string
  time: number
  title: string
  change: Removal | { kind: 'invoice'; id: string }
  rows: {
    table: 'clients' | 'orders' | 'returns' | 'products' | 'invoices'
    before: Backup['clients' | 'orders' | 'returns' | 'products' | 'invoices'][number]
    after?: string
  }[]
}
export function journal(
  table: string,
  item: Record<string, unknown>,
  changes?: Record<string, unknown> | null,
): JournalRow {
  const fields: Record<string, string> = {
    status: 'Статус',
    date: 'Дата',
    total: 'Сумма',
    paid: 'Оплачено',
    discount: 'Скидка',
    price: 'Цена',
    stock: 'Остаток',
    address: 'Адрес',
    name: 'Название',
    stage: 'Этап',
    invoiceDeleted: 'Удаление накладной',
    lines: 'Состав',
    comment: 'Комментарий',
    note: 'Пожелание',
    personalDiscount: 'Скидка клиента',
    creditLimit: 'Лимит',
    blockCredit: 'Блокировка',
    shippedOn: 'Отгрузка',
    buyer: 'Покупатель',
    activities: 'Контакты',
    deliveryMode: 'Доставка',
    reason: 'Причина',
    phone: 'Телефон',
  }
  const diff = Object.entries(changes ?? {}).flatMap(([key, value]) => {
    const field = key.split('.')[0]
    if (!fields[field]) return []
    if (field === 'lines')
      return [
        'Состав · ' +
          (Array.isArray(value) ? value.map((l) => l.name + ' × ' + l.qty).join(', ') : 'изменён'),
      ]
    return [
      fields[field] +
        (typeof value === 'object' || key !== field
          ? ''
          : ' · ' + (item[field] ?? '—') + ' → ' + (value ?? '—')),
    ]
  })
  return {
    id: crypto.randomUUID(),
    time: Date.now(),
    subject: String(item.id),
    title: table + ' · ' + String(item.name ?? item.number ?? item.id),
    description:
      changes === undefined ? 'Создано' : changes === null ? 'Удалено' : diff.join(' / ') || 'Изменено',
  }
}

import { test, expect } from 'vitest'
import { prepareClientBatch } from '@/features/clients/import/prepareClientBatch'
import { detectTable } from '@/features/clients/import/detectTable'
import { detectColumns } from '@/features/clients/import/detectColumns'
import type { ClientSheet } from '@/types/ClientSheet'
test('Строки до шапки, адрес с корпусом, координаты из ссылки, режим работы и повторный импорт', () => {
  const sheet: ClientSheet = {
    name: 'Клиенты',
    rows: [
      { number: 3, values: ['План'], links: {} },
      {
        number: 7,
        values: [
          '',
          'Рейс',
          '№ остановки',
          'Населённый пункт',
          'Район / сектор',
          'Категория',
          'Название точки',
          'Адрес для навигатора',
          'Телефон',
          'Режим работы',
        ],
        links: {},
      },
      {
        number: 8,
        values: [
          '',
          'Р02',
          '1',
          'ст-ца Летняя',
          'Центр',
          'Магазин',
          'Хлеб',
          'ул. Новая, 13, стр. 3',
          '',
          'Пн–Вт 10:00–15:00\nЧт 09:00–11:00',
        ],
        links: { 7: 'https://yandex.ru/maps/?rtext=~44.1%2C41.5&rtt=auto' },
      },
    ],
  }
  const { header } = detectTable(sheet)
  expect(header).toBe(1)
  const mapping = detectColumns(sheet, header)
  const batch = prepareClientBatch('import.xlsx', sheet, header, mapping, [], '2026-07-07')
  expect(batch.clients).toHaveLength(1)
  const c = batch.clients[0]
  expect(c).toMatchObject({
    name: 'Хлеб',
    house: '13, стр. 3',
    route: 'Р02',
    stop: '1',
    gps: '44.1,41.5',
    phone: '',
    localityType: 'Станица',
    locality: 'Летняя',
    stage: 'Знакомство',
    address: 'ст-ца Летняя, ул. Новая, 13, стр. 3',
    schedule: 'По договорённости',
  })
  expect(c.hours).toContain('\n')
  expect(
    prepareClientBatch(
      'again.xlsx',
      sheet,
      header,
      mapping,
      [{ ...c, name: 'Исправили', stage: 'Работает' }],
      '2026-07-08',
    ).duplicates,
  ).toBe(1)
})
test('Адрес в разных полях, номер без стандартного заголовка и новое отделение клиента', () => {
  const sheet: ClientSheet = {
    name: 'Точки',
    rows: [
      ['Улица', 'Контрагент', 'Дом', 'Сотовый №1', 'Город'],
      ['Полевая', 'Магазин', '1', '+7 000 111-11-11', 'Край'],
      ['Полевая', 'Магазин', '2', '+7 000 111-11-11', 'Край'],
    ].map((values, i) => ({ number: i + 1, values, links: {} })),
  }
  const fields = detectColumns(sheet, 0)
  expect(fields[3]).toBe('phone')
  const batch = prepareClientBatch('a.xlsx', sheet, 0, fields, [], '2026-07-07')
  expect(batch.clients).toHaveLength(2)
  expect(batch.clients[1].address).toBe('Край, Полевая, 2')
})

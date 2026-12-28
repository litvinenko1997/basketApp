import { test, expect } from 'vitest'
import { invoiceMessengerUrl } from '@/features/orders/invoiceMessengerUrl'

test('Открывает Telegram и WhatsApp с международным номером и подготовленным текстом', () => {
  expect(invoiceMessengerUrl('telegram', '+7 (999) 123-45-67', 'Счёт № 1')).toBe(
    'https://t.me/+79991234567?text=%D0%A1%D1%87%D1%91%D1%82%20%E2%84%96%201',
  )
  expect(invoiceMessengerUrl('whatsapp', '8 999 123-45-67', 'Счёт № 1')).toBe(
    'https://wa.me/79991234567?text=%D0%A1%D1%87%D1%91%D1%82%20%E2%84%96%201',
  )
})

test('Открывает MAX по выбранному номеру и корректно обрабатывает российский номер без кода', () => {
  expect(invoiceMessengerUrl('max', '9991234567', 'Накладная')).toBe('https://max.ru/u/79991234567')
})

test('Не формирует ссылку для пустого номера', () => {
  expect(() => invoiceMessengerUrl('telegram', '', 'Накладная')).toThrow('Укажите телефон клиента')
})

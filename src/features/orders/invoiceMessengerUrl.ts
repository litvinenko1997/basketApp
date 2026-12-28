import type { InvoiceShareTarget } from '@/types/Settings'

type MessengerTarget = Exclude<InvoiceShareTarget, 'share'>

export const invoiceShareTargetLabels: Record<InvoiceShareTarget, string> = {
  share: 'Поделиться',
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
  max: 'MAX',
}

export function invoiceMessengerUrl(target: MessengerTarget, phone: string, text: string) {
  const digits = phone.replace(/\D/g, '')
  const number =
    digits.length === 11 && digits.startsWith('8')
      ? '7' + digits.slice(1)
      : digits.length === 10 && digits.startsWith('9')
        ? '7' + digits
        : digits
  if (!number) throw Error('Укажите телефон клиента')

  if (target === 'telegram') return `https://t.me/+${number}?text=${encodeURIComponent(text)}`
  if (target === 'whatsapp') return `https://wa.me/${number}?text=${encodeURIComponent(text)}`
  return `https://max.ru/u/${number}`
}

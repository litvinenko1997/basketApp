import type { PdfInput } from '@/types/PdfInput'
import type { InvoiceAmount } from '@/types/InvoiceAmount'
import type { InvoiceTotals } from '@/types/InvoiceTotals'
import { posted } from '@/entities/orders/posted'
import { balance } from '@/entities/orders/balance'
import { transferred } from '@/entities/orders/transferred'
import { round } from '@/shared/lib/round'
import { sum } from '@/shared/lib/sum'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'
export function invoiceTotals(input: PdfInput): InvoiceTotals {
  const items: InvoiceAmount[] = []
  if (input.kind === 'return') {
    const r = input.record
    const settlement = input.sources.find((order) => order.id === r.settlementOrderId)
    const amount = settlement
      ? returnSettlementAmount(r, settlement)
      : r.resolution === 'Скидка'
        ? (r.credit ?? 0)
        : r.total
    items.push({ label: 'Стоимость возврата', amount: r.total, strong: true })
    if (r.resolution === 'Скидка')
      return {
        items,
        result: {
          label: r.discountRate !== undefined ? 'Скидка ' + r.discountRate + '%' : 'Скидка по акту',
          amount,
        },
      }
    return {
      items,
      result: {
        label: r.resolution === 'Обмен' ? 'К вычету из накладной' : 'К зачёту',
        amount,
      },
    }
  }
  const orders = input.kind === 'order' ? [input.order] : input.orders
  const lines = orders.flatMap((o) => o.lines)
  const full = sum(lines.map((l) => round(l.qty * l.priceAtOrder)))
  const discount = sum([full, ...lines.map((l) => -l.lineTotal)])
  const adjustment = sum(orders.map((o) => o.adjustment ?? 0))
  const refund = sum(orders.map((o) => o.refunded ?? 0))
  const returnCredit = sum(orders.map((o) => o.returnCredit ?? 0))
  const effectiveTotal = sum([input.total, -returnCredit])
  const paid = sum(orders.map((o) => o.paid))
  const applied = sum(orders.map((o) => Math.max(0, transferred(o))))
  const carried = sum(orders.map((o) => Math.max(0, -transferred(o))))
  const due = sum(orders.map((o) => Math.max(0, balance(o))))
  const credit = sum(orders.map((o) => Math.max(0, -balance(o))))
  if (discount > 0 || adjustment > 0) items.push({ label: 'До скидок', amount: full })
  if (discount > 0) items.push({ label: 'Скидка на товары', amount: -discount })
  if (adjustment > 0) items.push({ label: 'Скидка по актам', amount: -adjustment })
  if (input.kind === 'order' && !posted(input.order))
    return {
      items,
      result: {
        label: input.order.status === 'Черновик' ? 'Сумма заявки' : 'Сумма до отмены',
        amount: input.total,
      },
    }
  if (returnCredit) items.push({ label: 'Зачёт возвратов по актам', amount: -returnCredit })
  if (paid || refund || returnCredit || applied || carried) {
    items.push({
      label: input.kind === 'summary' ? 'Итого за период' : 'Итого по накладной',
      amount: effectiveTotal,
      strong: true,
    })
    if (refund) items.push({ label: 'Возврат денег', amount: -refund })
    if (applied) items.push({ label: 'Зачтено ранее', amount: -applied })
    if (carried) items.push({ label: 'Перенос на другие заказы', amount: carried })
    if (paid) items.push({ label: 'Получено', amount: -paid })
  }
  if (credit && due) items.push({ label: 'Отдельно к зачёту', amount: credit })
  return {
    items,
    result: credit && !due ? { label: 'К зачёту', amount: credit } : { label: 'К оплате', amount: due },
  }
}

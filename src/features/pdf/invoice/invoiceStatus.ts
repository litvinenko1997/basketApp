import type { PdfInput } from '@/types/PdfInput'
import { balance } from '@/entities/orders/balance'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { posted } from '@/entities/orders/posted'
export function invoiceStatus(input: PdfInput) {
  if (input.kind === 'return') return input.record.resolution ?? 'Возврат денег'
  if (input.kind === 'summary') return 'Отгрузок · ' + input.orders.length
  const o = input.order
  if (!posted(o)) return o.status === 'Отменён' ? 'Отменена' : 'Черновик'
  if (balance(o) < 0) return 'Есть переплата'
  if (!balance(o)) return !o.paid ? 'Расчёт закрыт' : shipmentDay(o) ? 'Оплачено' : 'Предоплата получена'
  if (o.status === 'Частично оплачен') return 'Частично оплачено'
  return shipmentDay(o) ? 'Ожидает оплаты' : 'К отгрузке'
}

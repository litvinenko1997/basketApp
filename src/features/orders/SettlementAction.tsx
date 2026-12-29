import type { Order } from '@/types/Order'
import { useState } from 'react'
import { Truck, Banknote, CheckCheck, WalletCards } from 'lucide-react'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { balance } from '@/entities/orders/balance'
import { SettlementDialog } from '@/features/orders/SettlementDialog'
export function SettlementAction({
  order,
  compact = false,
  iconOnly = compact,
}: {
  order: Order
  compact?: boolean
  iconOnly?: boolean
}) {
  const [action, open] = useState<'ship' | 'pay'>()
  const shipped = shipmentDay(order),
    due = balance(order)
  const label = !shipped ? 'Отгрузить' : due > 0 ? 'Оплачено' : 'Расчёт закрыт'
  return (
    <>
      {!shipped || due > 0 ? (
        <button
          type="button"
          className={(iconOnly ? 'icon ' : '') + 'primary'}
          title={label}
          aria-label={label}
          onClick={() => open(shipped ? 'pay' : 'ship')}
        >
          {shipped ? <Banknote /> : <Truck />}
          {!iconOnly && label}
        </button>
      ) : compact ? (
        <span className="closedMark" title={label}>
          <CheckCheck size={17} />
        </span>
      ) : null}
      {!compact && (!shipped || due <= 0) && (order.paid > 0 || due > 0) && (
        <button
          type="button"
          className={iconOnly ? 'icon' : ''}
          title={order.paid ? 'Уточнить оплату' : 'Предоплата'}
          aria-label={order.paid ? 'Уточнить оплату' : 'Предоплата'}
          onClick={() => open('pay')}
        >
          <WalletCards />
          {!iconOnly && (order.paid ? 'Уточнить оплату' : 'Предоплата')}
        </button>
      )}
      {action && (
        <SettlementDialog order={order} shipping={action === 'ship'} close={() => open(undefined)} />
      )}
    </>
  )
}

import type { Order } from '@/types/Order'
import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { Modal } from '@/shared/ui/Modal'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { balance } from '@/entities/orders/balance'
import { transferred } from '@/entities/orders/transferred'
import { shippingPreview } from '@/entities/orders/shippingPreview'
import { shipOrder } from '@/features/orders/shipOrder'
import { markPaid } from '@/features/orders/markPaid'
import { task } from '@/shared/lib/task'
export function SettlementDialog({
  order: o,
  shipping,
  close,
}: {
  order: Order
  shipping: boolean
  close: () => void
}) {
  const { today, orders } = useData()
  const preview = shipping ? shippingPreview(orders, o, today) : o
  const due = Math.max(0, balance(preview)),
    full = sum([o.paid, due])
  const [mode, set] = useState(shipping && due ? '' : 'full'),
    [value, enter] = useState('')
  const amount =
    mode === 'debt'
      ? o.paid
      : mode === 'partial'
        ? sum([o.paid, Number(value)])
        : mode === 'edit'
          ? Number(value)
          : full
  const left = sum([full, -amount])
  return (
    <Modal title={shipping ? 'Подтвердить отгрузку' : 'Оплата заявки'} close={close}>
      <form
        className="stack settlement"
        onSubmit={(e) => {
          e.preventDefault()
          if (!mode || !Number.isFinite(amount) || amount < 0 || left < 0) return
          void task(
            async () => {
              if (shipping) await shipOrder(o, amount)
              else await markPaid(o, amount)
              close()
            },
            shipping ? 'Отгрузка и расчёт сохранены' : 'Оплата сохранена',
          )
        }}
      >
        <div>
          <b>{o.buyer.name}</b>
          <small>
            № {o.number} · {o.buyer.address}
          </small>
        </div>
        <div className="settleFigure">
          <small>К оплате</small>
          <strong>{money(due)}</strong>
          {!!o.paid && <small>Получено ранее {money(o.paid)}</small>}
          {transferred(preview) > 0 && <small>Зачёт по возвратам −{money(transferred(preview))}</small>}
        </div>
        {due > 0 && (
          <fieldset>
            <legend>{shipping ? 'Как рассчитался клиент?' : 'Какую сумму получили?'}</legend>
            {[
              ['full', shipping ? 'Оплатил сразу' : 'Оплачено полностью'],
              ['partial', 'Частичная оплата'],
              ...(shipping ? [['debt', 'Без оплаты · в долг']] : []),
            ].map(([key, title]) => (
              <label key={key} className="check">
                <input
                  type="radio"
                  name="choice"
                  value={key}
                  checked={mode === key}
                  onChange={() => {
                    set(key)
                    enter('')
                  }}
                />
                {title}
              </label>
            ))}
          </fieldset>
        )}
        {!shipping && o.paid > 0 && (
          <label className="check">
            <input
              type="radio"
              name="choice"
              checked={mode === 'edit'}
              onChange={() => {
                set('edit')
                enter(String(o.paid))
              }}
            />
            Исправить общую сумму платежей
          </label>
        )}
        {(mode === 'partial' || mode === 'edit') && (
          <label>
            {mode === 'partial' ? 'Получено сейчас, ₽' : 'Всего получено, ₽'}
            <input
              type="number"
              step="0.01"
              min={mode === 'partial' ? 0.01 : 0}
              max={mode === 'partial' ? due : full}
              required
              inputMode="decimal"
              name="paid"
              value={value}
              onChange={(e) => enter(e.target.value)}
            />
          </label>
        )}
        {mode && left > 0 && <b>Остаток к оплате {money(left)}</b>}
        <div className="row end">
          <button type="button" onClick={close}>
            Назад
          </button>
          <button className="primary" disabled={!mode || left < 0 || (!shipping && amount === o.paid)}>
            {shipping ? 'Подтвердить отгрузку' : 'Сохранить оплату'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

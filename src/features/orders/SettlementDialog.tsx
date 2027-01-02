import { PhotoField } from '@/shared/ui/PhotoField'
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
  const { today, orders, clients } = useData()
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
  const [method, choose] = useState<string>(
      clients.find((c) => c.id === o.clientId)?.paymentMethod ?? 'cash',
    ),
    [cash, setCash] = useState(''),
    [transfer, setTransfer] = useState(''),
    [proof, setProof] = useState('')
  const delta = sum([amount, -o.paid]),
    sign = Math.sign(delta)
  const split =
    !method || !delta
      ? undefined
      : method === 'mix'
        ? {
            cash: sign * Number(cash),
            transfer: sign * Number(transfer),
            bank: sum([delta, -sign * Number(cash), -sign * Number(transfer)]),
          }
        : {
            cash: method === 'cash' ? delta : 0,
            transfer: method === 'transfer' ? delta : 0,
            bank: method === 'bank' ? delta : 0,
          }
  return (
    <Modal title={shipping ? 'Подтвердить отгрузку' : 'Оплата заявки'} close={close}>
      <form
        className="stack settlement"
        onSubmit={(e) => {
          e.preventDefault()
          if (!mode || !Number.isFinite(amount) || amount < 0 || left < 0) return
          void task(
            async () => {
              if (shipping) await shipOrder(o, amount, split, proof)
              else await markPaid(o, amount, split)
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
        {mode && !!delta && (
          <>
            <label>
              Способ расчёта
              <select value={method} onChange={(e) => choose(e.target.value)}>
                <option value="">Не указан</option>
                <option value="cash">Наличные</option>
                <option value="transfer">Перевод</option>
                <option value="bank">Расчётный счёт</option>
                <option value="mix">Смешанный</option>
              </select>
            </label>
            {method === 'mix' && split && (
              <div className="fields">
                <label>
                  Наличные, ₽
                  <input
                    type="number"
                    min="0"
                    step=".01"
                    max={Math.abs(delta)}
                    value={cash}
                    onChange={(e) => setCash(e.target.value)}
                  />
                </label>
                <label>
                  Перевод, ₽
                  <input
                    type="number"
                    min="0"
                    step=".01"
                    max={Math.max(0, sum([Math.abs(delta), -Number(cash)]))}
                    value={transfer}
                    onChange={(e) => setTransfer(e.target.value)}
                  />
                </label>
                <small>На счёт · {money(split.bank)}</small>
              </div>
            )}
          </>
        )}
        {shipping && (
          <details>
            <summary>Подтверждение доставки</summary>
            <PhotoField label="Фото передачи товара" value={proof} change={setProof} />
          </details>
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

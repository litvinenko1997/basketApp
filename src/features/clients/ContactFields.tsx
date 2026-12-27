import { stockLabel } from '@/entities/catalog/stockLabel'
import { useState } from 'react'
import type { Client } from '@/types/Client'
import { useData } from '@/shared/db/useData'
import { shiftDate } from '@/shared/lib/shiftDate'
export function ContactFields({ client: c }: { client?: Client }) {
  const { products, today } = useData()
  const [stage, stageSet] = useState(c?.stage ?? 'Знакомство'),
    [sample, choose] = useState(''),
    [date, dateSet] = useState(c?.nextDate ?? ''),
    [action, plan] = useState(c?.nextAction ?? '')
  return (
    <div className="fields wide">
      <label>
        Этап работы
        <select name="stage" value={stage} onChange={(e) => stageSet(e.target.value)}>
          {['Знакомство', 'Выдан образец', 'Переговоры', 'Работает', 'Пауза', 'Отказ'].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label>
        Выдать бесплатный образец
        <select
          name="sample"
          value={sample}
          onChange={(e) => {
            choose(e.target.value)
            if (e.target.value) {
              stageSet('Выдан образец')
              dateSet(date || shiftDate(today, 3))
              plan(action || 'Позвонить и узнать решение по образцу')
            }
          }}
        >
          <option value="">Без выдачи</option>
          {products
            .filter(
              (p) =>
                p.active &&
                (!p.produced || p.produced <= today) &&
                (p.stockMode !== 'tracked' || p.stock > 0) &&
                (!p.expires || p.expires >= today),
            )
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {stockLabel(p)}
              </option>
            ))}
        </select>
      </label>
      {sample && (
        <>
          <label>
            Количество образцов
            <input name="sampleQty" type="number" defaultValue="1" min="1" required />
          </label>
          <small>Образец не создаёт заказ и выручку. При складском учёте остаток уменьшится.</small>
        </>
      )}
      <label>
        Следующий контакт
        <input
          type="date"
          name="nextDate"
          required={!!sample}
          value={date}
          onChange={(e) => dateSet(e.target.value)}
        />
      </label>
      <label>
        Время
        <input type="time" name="nextTime" defaultValue={c?.nextTime || '10:00'} />
      </label>
      <label className="wide">
        Следующее действие
        <input
          name="nextAction"
          value={action}
          onChange={(e) => plan(e.target.value)}
          required={!!date}
          placeholder="Уточнить решение клиента"
        />
      </label>
      <label className="wide">
        Результат разговора
        <textarea name="result" placeholder="Что обсудили, о чём договорились" />
      </label>
    </div>
  )
}

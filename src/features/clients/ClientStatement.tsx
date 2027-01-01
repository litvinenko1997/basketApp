import { useState } from 'react'
import type { Period } from '@/types/Period'
import type { Client } from '@/types/Client'
import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { saveStatement } from '@/features/pdf/saveStatement'
import { statement } from '@/entities/metrics/statement'
import { balanceLabel } from '@/entities/metrics/balanceLabel'
import { task } from '@/shared/lib/task'
import { Modal } from '@/shared/ui/Modal'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { PeriodPicker } from '@/shared/ui/PeriodPicker'
import { useData } from '@/shared/db/useData'
import { Scale } from 'lucide-react'
export function ClientStatement({
  client,
  orders,
  returns,
  period,
  change,
}: {
  client: Client
  orders: Order[]
  returns: ReturnRecord[]
  period: Period
  change: (p: Period) => void
}) {
  const [open, show] = useState(false)
  const { today } = useData()
  const range = { from: period.from, to: period.mode === 'Всё время' ? today : period.to }
  const data = open ? statement(client.id, orders, returns, range) : null
  return (
    <>
      <button className="tint" onClick={() => show(true)}>
        <Scale />
        Акт сверки
      </button>
      {data && (
        <Modal title="Акт сверки" close={() => show(false)} className="clientStatementDialog">
          <div className="stack reconcile">
            <b className="reconcileClient">
              {client.name} · {client.address}
            </b>
            <PeriodPicker all value={period} change={change} />
            <div className="stats reconcileStats">
              {['На начало', 'Дебет', 'Кредит', 'На конец'].map((t, i) => (
                <div key={t}>
                  <small>{t}</small>
                  <h3>{money([data.opening, data.debit, data.credit, data.closing][i])}</h3>
                </div>
              ))}
            </div>
            <div className="notice reconcileBalance">
              <strong>
                {balanceLabel(data.closing)} · {money(Math.abs(data.closing))}
              </strong>
              <button
                className="primary"
                onClick={() =>
                  void task(async () => {
                    await saveStatement(client.id, range)
                    show(false)
                  }, 'Акт сверки сохранён')
                }
              >
                Сохранить акт в PDF
              </button>
            </div>
            <small className="reconcileHint">
              Плюс увеличивает долг покупателя, минус уменьшает. Взаимозачёты между накладными не меняют
              общий баланс. При повторном сохранении акт за этот период обновится.
            </small>
            {data.estimated && (
              <small>Для старых оплат без даты использована дата отгрузки или создания заявки.</small>
            )}
            {!data.rows.length && <small>В этом периоде не было операций.</small>}
            {data.rows.map((r, i) => (
              <a key={i} href={r.href} className="item">
                <div>
                  <b>{r.title}</b>
                  <small>{shortDate(r.date)}</small>
                </div>
                <div>
                  <b>
                    {r.amount > 0 ? '+' : ''}
                    {money(r.amount)}
                  </b>
                  <small>Сальдо {money(r.balance)}</small>
                </div>
              </a>
            ))}
          </div>
        </Modal>
      )}
    </>
  )
}

import { useState } from 'react'
import type { visitQueue } from '@/entities/clients/visitQueue'
import { finishVisit } from '@/features/clients/finishVisit'
import { shiftDate } from '@/shared/lib/shiftDate'
import { shortDate } from '@/shared/lib/shortDate'
import { day } from '@/shared/lib/day'
import { task } from '@/shared/lib/task'
import { Phone, Plus, Clock3 } from 'lucide-react'
export function VisitQueue({
  rows,
  plan = false,
}: {
  rows: ReturnType<typeof visitQueue>
  plan?: boolean
}) {
  const [active, open] = useState('')
  if (!rows.length) return null
  return (
    <section className="panel stack visitQueue">
      <h3>
        <Clock3 size={16} /> {plan ? 'До передачи в цех' : 'Контакты на сегодня'} · {rows.length}
      </h3>
      {plan && (
        <small>
          Клиенты со статусом «Работает» ждут решения по поставке. Подтвердите заявку, пропустите день
          или перенесите контакт.
        </small>
      )}
      {rows.map(({ client: c, date, time, target, reason, required }) => (
        <div key={c.id} className="stack visitLine">
          <div className="row spread wrap">
            <a href={'#/clients/' + c.id} className="grow">
              <b>{c.name}</b>
              <small>{[c.route, c.address].filter(Boolean).join(' · ')}</small>
              <small>
                {shortDate(date, false)} · {time} мск · {reason}
                {c.contact ? ' · ' + c.contact : ''}
                {c.hours && c.hours !== 'Не указан' ? ' · ' + c.hours : ''}
              </small>
              {required && (
                <small className="planDue">Поставка {shortDate(target)} · ждём решение</small>
              )}
            </a>
            <div className="row smallGap">
              {c.phone && (
                <a className="icon" aria-label={'Звонок ' + c.name} href={'tel:' + c.phone}>
                  <Phone />
                </a>
              )}
              <a
                className="icon tint"
                title="Оформить заказ"
                aria-label={'Заказ ' + c.name}
                href={'#/orders/new/' + c.id + '/' + target}
              >
                <Plus />
              </a>
              <button type="button" onClick={() => open(active === c.id ? '' : c.id)}>
                Итог
              </button>
            </div>
          </div>
          {active === c.id && (
            <div className="stack">
              {c.phones?.map((p) => (
                <a key={p.phone} className="link" href={'tel:' + p.phone}>
                  {p.name || c.contact} · {p.position} {p.phone}
                </a>
              ))}
              <div className="row wrap">
                {required ? (
                  <button
                    type="button"
                    onClick={() =>
                      void task(
                        () => finishVisit(c.id, date, 'Пропуск', '', target),
                        'Поставка пропущена · ' + shortDate(target),
                      )
                    }
                  >
                    Пропустить день · {shortDate(target, false)}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      void task(() => finishVisit(c.id, date, 'Связались'), 'Контакт сохранён')
                    }
                  >
                    Связались
                  </button>
                )}
              </div>
              <form
                className="row wrap"
                onSubmit={(e) => {
                  e.preventDefault()
                  const val = String(new FormData(e.currentTarget).get('postpone'))
                  void task(
                    () => finishVisit(c.id, date, 'Перенос', val, required ? target : undefined),
                    'Контакт перенесён',
                  )
                }}
              >
                <label>
                  Следующий контакт
                  <input
                    className="auto"
                    type="date"
                    aria-label="Связаться позже"
                    name="postpone"
                    required
                    min={shiftDate(date > day() ? date : day(), 1)}
                  />
                </label>
                <button>Перенести</button>
              </form>
            </div>
          )}
        </div>
      ))}
    </section>
  )
}

import { useState } from 'react'
import type { Client } from '@/types/Client'
import { ContactFields } from '@/features/clients/ContactFields'
import { commitContact } from '@/features/clients/commitContact'
import { task } from '@/shared/lib/task'
import { shortDate } from '@/shared/lib/shortDate'
import { CalendarPlus, Check } from 'lucide-react'
export function ContactHistory({ client: c }: { client: Client }) {
  const [edit, toggle] = useState(false)
  return (
    <section className="panel stack">
      <div className="row spread wrap">
        <h2>Работа с клиентом</h2>
        <span className="tag blue">{c.stage}</span>
      </div>
      {c.nextDate && (
        <div className="notice">
          <b>
            {shortDate(c.nextDate)} · {c.nextTime}
          </b>{' '}
          {c.nextAction}
        </div>
      )}
      <div className="row wrap">
        <button className="tint" onClick={() => toggle(!edit)}>
          <CalendarPlus />
          {edit ? 'Свернуть' : 'Контакт или образец'}
        </button>
        {c.nextDate && (
          <button
            onClick={() =>
              void task(async () => {
                const f = new FormData()
                f.set('result', 'Выполнено: ' + c.nextAction)
                await commitContact({ ...c, nextDate: '', nextAction: '' }, f)
                toggle(false)
              }, 'Задача выполнена')
            }
          >
            <Check />
            Выполнено
          </button>
        )}
      </div>
      {edit && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            void task(async () => {
              await commitContact(
                {
                  ...c,
                  stage: String(f.get('stage')),
                  nextAction: String(f.get('nextAction')),
                  nextTime: String(f.get('nextTime')),
                  nextDate: String(f.get('nextDate')),
                },
                f,
              )
              toggle(false)
            }, 'Контакт сохранён')
          }}
        >
          <ContactFields client={c} />
          <button className="primary">Сохранить контакт</button>
        </form>
      )}
      <details>
        <summary>История контактов · {c.activities.length}</summary>
        {c.activities.map((a) => (
          <div key={a.at} className="item">
            <div>
              <b>{a.result}</b>
              {a.sample && (
                <p>
                  Образец · {a.sample.name} × {a.sample.qty} {a.sample.unit}
                </p>
              )}
              <small>
                {a.stage} · {new Date(a.at).toLocaleString('ru-RU')}
              </small>
            </div>
          </div>
        ))}
      </details>
    </section>
  )
}

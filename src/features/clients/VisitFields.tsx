import type { Client } from '@/types/Client'
import { useState } from 'react'
import { Choice } from '@/shared/ui/Choice'
import { day } from '@/shared/lib/day'
export function VisitFields({ client: c }: { client?: Client }) {
  const list = [
    'По договорённости',
    'Разово',
    'Ежедневно',
    'Через день',
    'Каждые N дней',
    'Пн, Ср, Пт',
    'Вт, Чт',
    'Пн, Вт, Ср, Чт, Пт',
    'Пн',
    'Вт',
    'Ср',
    'Чт',
    'Пт',
    'Сб',
    'Вс',
    'Свои дни недели',
  ]
  const [mode, set] = useState(c?.schedule ?? list[0])
  return (
    <>
      <Choice
        name="hours"
        label="График работы точки"
        initial={c?.hours ?? 'Не указан'}
        options={[
          'Не указан',
          'Круглосуточно',
          'Ежедневно 08–20',
          'Ежедневно 09–21',
          'Ежедневно 08–22',
          'Ежедневно 10–22',
          'Пн–Пт 09–18',
          'Пн–Сб 09–19',
          ...(c?.hours?.includes('\n') ? [c.hours] : []),
        ]}
      />
      <label>
        Действие
        <select name="visitType" defaultValue={c?.visitType}>
          <option>Звонок</option>
          <option>Визит</option>
        </select>
      </label>
      <label>
        График контактов
        <select name="schedule" value={mode} onChange={(e) => set(e.target.value)}>
          {[...new Set([...list, mode])].map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
      {mode !== 'По договорённости' && (
        <>
          <label>
            {mode === 'Разово' ? 'Дата контакта' : 'Начало графика'}
            <input type="date" name="visitStart" required defaultValue={c?.visitStart ?? day()} />
          </label>
          <label>
            Время напоминания (мск)
<input type="time" required name="visitTime" defaultValue={c?.visitTime??'10:00'}/>
</label>
<label>Для какой поставки
            <select name="visitLead" defaultValue={c?.visitLead ?? 1}>
              <option value="1">На следующий день</option>
              <option value="0">В день контакта</option>
            </select>
          </label>
          {mode === 'Каждые N дней' && (
            <label>
              Интервал в днях
              <input
                type="number"
                min={1}
                max={365}
                name="visitInterval"
                required
                defaultValue={c?.visitInterval ?? 3}
              />
            </label>
          )}
          {mode === 'Свои дни недели' && (
            <div className="wide row wrap">
              {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => (
                <label key={d} className="check">
                  <input
                    type="checkbox"
                    name="weekday"
                    value={d}
                    defaultChecked={c?.weekdays?.includes(d)}
                  />
                  {d}
                </label>
              ))}
            </div>
          )}
          <small className="wide">
            Если точка ещё закрыта, напомним к открытию. После закрытия — за минуту до конца смены. В выходные точки регулярных задач нет. Для своего графика укажите, например, «Пн–Пт 09:00–18:00». Если часы не распознаны, используется выбранное время.
</small><small className="wide">План цеха ждёт только клиентов со статусом «Работает». После разговора оформите заявку,
            пропустите конкретный день или укажите новую дату контакта.
          </small>
        </>
      )}
    </>
  )
}

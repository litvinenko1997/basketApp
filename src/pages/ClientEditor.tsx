import { paymentTerm } from '@/entities/orders/paymentTerm'
import { PaymentFields } from '@/shared/ui/PaymentFields'
import { GpsField } from '@/features/clients/GpsField'
import { Choice } from '@/shared/ui/Choice'
import { ContactFields } from '@/features/clients/ContactFields'
import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { PhotoField } from '@/shared/ui/PhotoField'
import { Fields } from '@/shared/ui/Fields'
import { task } from '@/shared/lib/task'
import { saveClient } from '@/features/clients/saveClient'
import { Empty } from '@/shared/ui/Empty'
export function ClientEditor({ id }: { id?: string }) {
  const { clients, settings } = useData(),
    c = clients.find((c) => c.id === id)
  const [photo, set] = useState(c?.photo ?? ''),
    [term, setTerm] = useState(paymentTerm(c)),
    [days, setDays] = useState(c?.days ?? 0)
  if (id && !c) return <Empty text="Клиент не найден" />
  return (
    <form
      className="editor stack"
      onSubmit={(e) => {
        e.preventDefault()
        const f = e.currentTarget
        void task(() => saveClient(f, photo, c), 'Клиент сохранён', id ? 'clients/' + id : 'clients')
      }}
    >
      <Fields title="Торговая точка">
        <label>
          Наименование клиента *
          <input name="name" required defaultValue={c?.name} placeholder="ООО «Маяк»" />
        </label>
        <label>
          Название точки *
          <input name="outlet" required defaultValue={c?.outlet} placeholder="Магазин у дома" />
        </label>
        <Choice
          name="kind"
          label="Тип точки *"
          required
          initial={c?.kind ?? 'Магазин'}
          options={[
            ...new Set([
              'Магазин',
              'Супермаркет',
              'Кафе',
              'Ресторан',
              'Киоск',
              'Пекарня',
              'Оптовик',
              ...clients.map((c) => c.kind),
            ]),
          ]}
        />
        <label>
          ИНН
          <input name="inn" inputMode="numeric" defaultValue={c?.inn} />
        </label>
        <label>
          Контактное лицо *<input name="contact" required defaultValue={c?.contact} />
        </label>
        <label>
          Телефон *
          <input
            type="tel"
            required
            name="phone"
            defaultValue={c?.phone}
            placeholder="+7 000 000-00-00"
          />
        </label>
      </Fields>
      <Fields title="Адрес и маршрут">
        <label>
          Тип населённого пункта *
          <select name="localityType" defaultValue={c?.localityType}>
            {['Город', 'Село', 'Посёлок', 'Деревня', 'Станица', 'Хутор', 'ПГТ', 'Аул', 'Другое'].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </select>
        </label>
        {(['locality', 'street', 'house', 'district'] as const).map((field, i) => (
          <label key={field}>
            {['Населённый пункт *', 'Улица *', 'Дом, корпус *', 'Район'][i]}
            <input name={field} required={i !== 3} list={'list-' + field} defaultValue={c?.[field]} />
            <datalist id={'list-' + field}>
              {[...new Set(clients.map((v) => v[field]))].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </datalist>
          </label>
        ))}
        <GpsField initial={c?.gps} />
        <PhotoField label="Фото фасада" value={photo} change={set} />
      </Fields>
      {!c && (
        <Fields title="Контакт и образцы">
          <ContactFields />
        </Fields>
      )}
      <Fields title="Условия работы">
        <PaymentFields
          value={term}
          days={days}
          change={(t, d) => {
            setTerm(t)
            setDays(d)
          }}
        />
        <label>
          Свой минимум, ₽
          <input
            type="number"
            step=".01"
            min="0"
            name="minimumOrder"
            defaultValue={c?.minimumOrder}
            placeholder={'Из профиля · ' + (settings.minimumOrder ?? 0) + ' ₽'}
          />
        </label>
        <label className="wide">
          График визитов *
          <input
            name="schedule"
            required
            list="schedule-list"
            placeholder="Выберите или укажите дни"
            defaultValue={c?.schedule}
          />
          <datalist id="schedule-list">
            {[
              'Ежедневно',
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
              'По договорённости',
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </datalist>
        </label>
        {!c && (
          <label className="wide">
            Заметки
            <textarea name="notes" />
          </label>
        )}
      </Fields>
      <div className="row end">
        <a className="btn" href={id ? '#/clients/' + id : '#/clients'}>
          Отмена
        </a>
        <button className="primary">Сохранить клиента</button>
      </div>
    </form>
  )
}

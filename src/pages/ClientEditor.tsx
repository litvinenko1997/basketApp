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
import { VisitFields } from '@/features/clients/VisitFields'
import { ClientPhones } from '@/features/clients/ClientPhones'
import { DeliveryAddresses } from '@/features/clients/DeliveryAddresses'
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
        <label className="check">
          Обмен товара
          <input type="checkbox" name="exchange" defaultChecked={c?.exchange ?? true} />
        </label>
        <ClientPhones client={c} />
      </Fields>
      <Fields title="Адрес и маршрут">
        <label>
          Рейс
          <input name="route" defaultValue={c?.route} list="routes" />
          <datalist id="routes">
            {[...new Set(clients.map((v) => v.route).filter(Boolean))].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </datalist>
        </label>
        <label>
          № остановки
          <input name="stop" inputMode="numeric" defaultValue={c?.stop} />
        </label>
        <label>
          Тип населённого пункта *
          <select name="localityType" defaultValue={c?.localityType}>
            {[
              ...new Set([
                'Город',
                'Село',
                'Посёлок',
                'Деревня',
                'Станица',
                'Хутор',
                'ПГТ',
                'Аул',
                'Другое',
                ...(c?.localityType ? [c.localityType] : []),
              ]),
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {(['locality', 'street', 'house', 'district'] as const).map((field, i) => (
          <label key={field}>
            {['Населённый пункт', 'Улица', 'Дом, корпус', 'Район'][i]}
            {i !== 3 && !c?.source && ' *'}
            <input
              name={field}
              required={i !== 3 && !c?.source}
              list={'list-' + field}
              defaultValue={c?.[field]}
            />
            <datalist id={'list-' + field}>
              {[...new Set(clients.map((v) => v[field]))].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </datalist>
          </label>
        ))}
        <GpsField initial={c?.gps} />
        {c?.gps && (
          <small className="wide">
            Навигатор использует координаты. Если точка переехала, обновите GPS или очистите поле для
            маршрута по адресу.
          </small>
        )}
        <PhotoField label="Фото фасада" value={photo} change={set} />
        <DeliveryAddresses initial={c?.addresses} />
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
        {c ? (
          <a className="link" href={'#/clients/' + c.id + '/visits'}>
            Часы работы и график в разделе «Визиты»
          </a>
        ) : (
          <VisitFields />
        )}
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

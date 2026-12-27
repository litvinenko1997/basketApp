import { ContactFields } from '@/features/clients/ContactFields'
import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { PhotoField } from '@/shared/ui/PhotoField'
import { Fields } from '@/shared/ui/Fields'
import { task } from '@/shared/lib/task'
import { saveClient } from '@/features/clients/saveClient'
import { Empty } from '@/shared/ui/Empty'
export function ClientEditor({ id }: { id?: string }) {
  const { clients } = useData(),
    c = clients.find((c) => c.id === id)
  const [photo, set] = useState(c?.photo ?? ''),
    [deferred, setDeferred] = useState(!!c?.days)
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
        <label>
          Тип точки *<input name="kind" list="kinds" required defaultValue={c?.kind ?? 'Магазин'} />
          <datalist id="kinds">
            {[
              ...new Set([
                'Магазин',
                'Супермаркет',
                'Кафе',
                'Ресторан',
                'Киоск',
                ...clients.map((c) => c.kind),
              ]),
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </datalist>
        </label>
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
        <label>
          Координаты GPS
          <input name="gps" placeholder="53.1959, 50.1002" defaultValue={c?.gps} />
        </label>
        <PhotoField label="Фото фасада" value={photo} change={set} />
      </Fields>
      <Fields title="Контакт и образцы">
        <ContactFields client={c} />
      </Fields>
      <Fields title="Условия работы">
        <label>
          Оплата *
          <select
            value={deferred ? 'yes' : 'no'}
            onChange={(e) => setDeferred(e.target.value === 'yes')}
          >
            <option value="no">Предоплата</option>
            <option value="yes">С отсрочкой</option>
          </select>
        </label>
        {deferred ? (
          <label>
            Отсрочка, дней *
            <input name="days" type="number" min="1" max="365" required defaultValue={c?.days || 7} />
          </label>
        ) : (
          <input type="hidden" name="days" value="0" />
        )}
        <label>
          График визитов *
          <input
            name="schedule"
            required
            placeholder="Пн, Ср, Пт или Ежедневно"
            defaultValue={c?.schedule}
          />
        </label>
        <label className="wide">
          Заметки
          <textarea name="notes" defaultValue={c?.notes} />
        </label>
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

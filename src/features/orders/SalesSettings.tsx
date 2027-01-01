import { DeliveryScheduleFields } from './DeliveryScheduleFields'
import { deliverySchedules } from './deliverySchedules'
import { useData } from '@/shared/db/useData'
import { db } from '@/shared/db/db'
import { task } from '@/shared/lib/task'
import { Settings } from '@/types/Settings'
import { DEFAULT_DELIVERY_DAYS } from '@/shared/lib/deliverySchedule'

export function SalesSettings() {
  const { settings } = useData()
  const deliveryDays = settings.deliveryDays ?? DEFAULT_DELIVERY_DAYS
  return (
    <form
      key={JSON.stringify([
        settings.commission,
        settings.deductReturns,
        settings.minimumOrder,
        settings.mapProvider,
        settings.monthlyGoal,
        settings.inactivityDays,
        settings.productInactivityDays,
        settings.deliveryDays,
      ])}
      id="sales"
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        void task(async () => {
          const schedule = String(f.get('deliverySchedule'))
          const days =
            schedule === 'custom'
              ? f.getAll('deliveryDays').map(Number)
              : schedule === 'weekdays'
                ? deliverySchedules.weekdays
                : schedule === 'sixDays'
                  ? deliverySchedules.sixDays
                  : schedule === 'everyDay'
                    ? deliverySchedules.everyDay
                    : undefined
          if (!days) throw Error('Выберите график доставки')
          if (!days.length) throw Error('Выберите хотя бы один день доставки')
          await db.settings.put(
            Settings.parse({
              ...settings,
              deliveryDays: [...days],
              minimumOrder: Number(f.get('minimumOrder')),
              monthlyGoal: Number(f.get('monthlyGoal')),
              inactivityDays: Number(f.get('inactivityDays')),
              productInactivityDays: Number(f.get('productInactivityDays')),
              commission: Number(f.get('commission')),
              deductReturns: f.has('deductReturns'),
              mapProvider: f.get('mapProvider'),
            }),
          )
        }, 'Условия продаж и доставки сохранены')
      }}
    >
      <h2>Продажи и доход</h2>
      <div className="fields">
        <DeliveryScheduleFields key={deliveryDays.join(',')} days={deliveryDays} />
      </div>
      <label className="check">
        <input type="checkbox" name="deductReturns" defaultChecked={settings.deductReturns ?? false} />
        Учитывать возвраты в выручке и доходе торгового
      </label>
      <div className="fields">
        <label>
          Минимальный заказ, ₽
          <input
            name="minimumOrder"
            type="number"
            step=".01"
            min="0"
            max="1000000000"
            inputMode="decimal"
            defaultValue={settings.minimumOrder ?? 0}
            required
          />
        </label>
        <label>
          Доход представителя, %
          <input
            name="commission"
            type="number"
            step=".01"
            min="0"
            max="100"
            inputMode="decimal"
            defaultValue={settings.commission ?? 0}
            required
          />
        </label>
        <label>
          План продаж на месяц, ₽
          <input
            name="monthlyGoal"
            type="number"
            step=".01"
            min={0}
            max={1e12}
            inputMode="decimal"
            defaultValue={settings.monthlyGoal ?? 0}
            required
          />
        </label>
        <label>
          Клиент без заказов, дней
          <input
            name="inactivityDays"
            type="number"
            list="absenceDays"
            min={1}
            max={3650}
            inputMode="numeric"
            defaultValue={settings.inactivityDays ?? 30}
            required
          />
          <datalist id="absenceDays">
            {[7, 14, 21, 30, 60, 90].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </datalist>
        </label>
        <label>
          Повтор позиции, дней
          <input
            name="productInactivityDays"
            type="number"
            list="productInactivityDaysList"
            min={1}
            max={3650}
            inputMode="numeric"
            defaultValue={settings.productInactivityDays ?? 14}
            required
          />
          <datalist id="productInactivityDaysList">
            {[7, 14, 21, 30, 60, 90].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </datalist>
          <small>Товар попадёт в «Что предложить», если его не заказывали столько дней.</small>
        </label>
        <label className="wide">
          Навигатор
          <select name="mapProvider" defaultValue={settings.mapProvider ?? 'google'}>
            <option value="google">Google Карты</option>
            <option value="yandex">Яндекс Карты</option>
          </select>
        </label>
      </div>
      <small>
        Доход начисляется на оплаченную часть отгрузок. Аванс засчитывается при отгрузке, долг — при
        оплате. Если включить вычет возвратов, стоимость возвращённых товаров уменьшит выручку и при
        возврате денег, и при обмене. Зачёт войдёт в расчёт на новой отгрузке.
      </small>
      <small>
        План применяется к текущему календарному месяцу. В список «Без заказов» попадут клиенты с прошлой
        отгрузкой и без новых подтверждённых заявок.
      </small>
      <div>
        <button className="primary">Сохранить условия</button>
      </div>
    </form>
  )
}

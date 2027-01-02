import { Diagnostics } from '@/features/sync/Diagnostics'
import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { db } from '@/shared/db/db'
import { task } from '@/shared/lib/task'
import { Settings } from '@/types/Settings'
import { signOut } from '@/features/auth/signOut'
import { changePassword } from '@/features/auth/changePassword'
import { removeAuthWhitespace } from '@/features/auth/removeAuthWhitespace'
import { SalesSettings } from '@/features/orders/SalesSettings'
import { Journal } from '@/features/removal/Journal'
import { BackupPanel } from '@/features/sync/BackupPanel'

import { clearCache } from '@/features/sync/clearCache'
import { LogOut } from 'lucide-react'
import { Sections } from '@/shared/ui/Sections'
export function Profile({ anchor }: { anchor?: string }) {
  const { settings } = useData()
  const tabs = ['Реквизиты', 'Продажи', 'Копии', 'Безопасность']
  const [tab, set] = useState(
    anchor === 'backup'
      ? 'Копии'
      : anchor === 'sales'
        ? 'Продажи'
        : anchor === 'data'
          ? 'Безопасность'
          : 'Реквизиты',
  )
  return (
    <div className="stack editor">
      <Sections items={tabs} active={tab} select={set} />
      {tab === 'Реквизиты' && (
        <section className="panel stack">
          <div className="row spread">
            <h2>От кого накладная</h2>
            <button
              className="icon danger"
              title="Выйти"
              aria-label="Выйти"
              onClick={() => void signOut()}
            >
              <LogOut />
            </button>
          </div>
          <form
            className="stack"
            key={JSON.stringify([
              settings.agent,
              settings.position,
              settings.phone,
              settings.address,
              settings.company,
              settings.inn,
              settings.details,
            ])}
            onSubmit={(e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              void task(
                () => db.settings.put(Settings.parse({ ...settings, ...Object.fromEntries(f) })),
                'Профиль обновлён',
              )
            }}
          >
            <div className="fields">
              <label>
                ФИО представителя *<input required name="agent" defaultValue={settings.agent} />
              </label>
              <label>
                Должность
                <input
                  name="position"
                  placeholder="Торговый представитель"
                  defaultValue={settings.position}
                />
              </label>
              <label>
                Адрес поставщика
                <input name="address" defaultValue={settings.address} />
              </label>
              <label>
                Телефон для связи
                <input type="tel" name="phone" defaultValue={settings.phone} />
              </label>
              <label>
                Организация или ИП *<input required name="company" defaultValue={settings.company} />
              </label>
              <label>
                ИНН
                <input name="inn" defaultValue={settings.inn} />
              </label>
              <label className="wide">
                Банк и платёжные реквизиты
                <textarea
                  name="details"
                  rows={3}
                  placeholder="Название банка, БИК, расчётный и корреспондентский счета"
                  defaultValue={settings.details}
                />
              </label>
            </div>
            <small>
              Новые накладные будут содержать эти данные. В старых останутся реквизиты на момент
              оформления.
            </small>
            <div>
              <button className="primary">Сохранить профиль</button>
            </div>
          </form>
        </section>
      )}
      {tab === 'Продажи' && <SalesSettings />}
      {tab === 'Копии' && (
        <>
          <Diagnostics />
          <BackupPanel />
          <Journal />
        </>
      )}
      {tab === 'Безопасность' && (
        <>
          <section className="panel stack">
            <h2>Пароль для входа</h2>
            <small>
              Вход в приложение действует только на этом устройстве. Данные в браузере не зашифрованы.
            </small>
            <form
              className="fields"
              onSubmit={(e) => {
                e.preventDefault()
                const f = e.currentTarget
                void task(() => changePassword(f), 'Пароль изменён')
              }}
            >
              <label className="wide">
                Текущий пароль
                <input
                  name="old"
                  type="password"
                  autoComplete="current-password"
                  maxLength={128}
                  onInput={(e) => {
                    e.currentTarget.value = removeAuthWhitespace(e.currentTarget.value)
                  }}
                  required
                />
              </label>
              <label>
                Новый пароль
                <input
                  name="next"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  onInput={(e) => {
                    e.currentTarget.value = removeAuthWhitespace(e.currentTarget.value)
                  }}
                  placeholder="Не менее 8 символов"
                />
              </label>
              <label>
                Повторите пароль
                <input
                  name="repeat"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  onInput={(e) => {
                    e.currentTarget.value = removeAuthWhitespace(e.currentTarget.value)
                  }}
                  required
                />
              </label>
              <div>
                <button>Сменить пароль</button>
              </div>
            </form>
          </section>
          <section className="panel stack" id="data">
            <h2>Данные приложения</h2>
            <div className="row wrap">
              <button
                onClick={() => {
                  if (confirm('Обновить кэш и перезагрузить приложение? База сохранится.'))
                    void task(() => clearCache())
                }}
              >
                Очистить кэш
              </button>
            </div>
            <small>Перед очисткой данных браузера сохраните копию JSON.</small>
          </section>
        </>
      )}
    </div>
  )
}

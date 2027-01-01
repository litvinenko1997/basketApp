import { useEffect, useState } from 'react'
import { configurePush } from './configurePush'
import { parseClientSession } from '@/features/auth/parseClientSession'
import { Bell } from 'lucide-react'
export function PushSettings({ profile, ready }: { profile: boolean; ready: boolean }) {
  const supported =
    'Notification' in window &&
    'PushManager' in window &&
    'serviceWorker' in navigator &&
    !import.meta.env.DEV
  const user = parseClientSession(localStorage.getItem('basket.session') || '')
  const owner = user ? 'user:' + user.clientId : 'admin'
  const [active, set] = useState(false),
    [busy, wait] = useState(false),
    [notice, report] = useState('')
  const [off, disable] = useState(() => !!localStorage.getItem('basket.push.off.' + owner))
  const [later, defer] = useState(false)
  useEffect(() => {
    if (!supported) return
    const abort = new AbortController()
    navigator.serviceWorker.addEventListener(
      'message',
      (event) => {
        if (event.data === 'basket:pushDelivered')
          report('Проверка пройдена. Браузер получил уведомление.')
      },
      { signal: abort.signal },
    )
    return () => abort.abort()
  }, [supported])
  useEffect(() => {
    if (!ready || off || active || !supported || Notification.permission !== 'granted') return
    let live = true
    wait(true)
    void configurePush(true, false, owner)
      .then(() => {
        if (live) {
          set(true)
          report('')
        }
      })
      .catch(() => {
        if (live) report('Не удалось подключиться. Повторите попытку в профиле.')
      })
      .finally(() => {
        if (live) wait(false)
      })
    return () => {
      live = false
    }
  }, [ready, supported, owner, off])
  if (
    !profile &&
    (!ready || !supported || active || later || off || busy || Notification.permission === 'denied')
  )
    return null
  return (
    <section className="panel stack" style={{ marginBottom: 12 }}>
      <div className="row spread wrap">
        <h3>Уведомления браузера</h3>
        <span>
          {active
            ? 'Включены'
            : off
              ? 'Выключены'
              : busy
                ? 'Подключение…'
                : !ready
                  ? 'Нет подключения'
                  : supported && Notification.permission === 'default'
                    ? 'Нужно разрешение'
                    : 'Не подключены'}
        </span>
      </div>
      <small>
        {user
          ? 'Статусы ваших заказов и напоминание в 17:00 мск, если заказ на ближайшую доставку ещё не оформлен.'
          : 'Новые заявки, статусы заказов и время звонков и визитов.'}
      </small>
      {supported ? (
        <div className="row wrap">
          <button
            type="button"
            className={active ? 'tint' : 'primary'}
            disabled={busy || !ready}
            onClick={async () => {
              wait(true)
              report('')
              try {
                await configurePush(!active, true, owner)
                disable(active)
                set(!active)
                if (!active) report('Проверьте тестовое уведомление на этом устройстве.')
              } catch (error) {
                report(
                  error instanceof DOMException
                    ? 'Браузер не смог оформить подписку. Проверьте разрешения сайта, интернет и настройки уведомлений устройства.'
                    : error instanceof Error
                      ? error.message
                      : 'Не удалось включить уведомления',
                )
              } finally {
                wait(false)
              }
            }}
          >
            <Bell />
            {busy
              ? 'Подождите…'
              : active
                ? 'Отключить уведомления'
                : Notification.permission === 'default'
                  ? 'Разрешить уведомления'
                  : 'Включить уведомления'}
          </button>
          {profile && active && (
            <button
              type="button"
              disabled={busy || !ready}
              onClick={async () => {
                wait(true)
                report(
                  'Ждём ответ браузера. Если уведомления нет, проверьте настройки сайта и устройства.',
                )
                try {
                  await configurePush(true, true, owner)
                } catch {
                  report('Проверка не удалась. Проверьте соединение и разрешения сайта.')
                } finally {
                  wait(false)
                }
              }}
            >
              Проверить доставку
            </button>
          )}
          {!profile && (
            <button type="button" onClick={() => defer(true)}>
              Позже
            </button>
          )}
        </div>
      ) : (
        <small>
          Откройте сайт в браузере с поддержкой Web Push. На iPhone добавьте сайт на экран «Домой» и
          откройте его оттуда.
        </small>
      )}
      {supported && Notification.permission === 'denied' && (
        <small>
          Браузер блокирует уведомления. Разрешите их в настройках сайта и обновите страницу.
        </small>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  )
}

import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, Eye, EyeOff, UserRound, LockKeyhole, CloudOff } from 'lucide-react'
import { getDevice } from '@/shared/db/getDevice'
import { task } from '@/shared/lib/task'
import { signIn } from '@/features/auth/signIn'
import { Brand } from '@/shared/ui/Brand'
export function Login() {
  const device = useLiveQuery(getDevice, [])
  const [visible, toggle] = useState(false)
  return (
    <main className="login">
      <div className="showcase">
        <Brand />
        <div className="hero">
          <img className="scene" src="./sales.svg" alt="" />
          <h1>Продажи под рукой</h1>
          <p>
            Клиенты, товары и заказы в одном месте.
            <br />
            Работайте даже без интернета.
          </p>
        </div>
        <div className="row footMark">
          <CloudOff size={17} /> Доступно офлайн
        </div>
      </div>
      <div className="signin">
        <Brand />
        {device && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const f = e.currentTarget
              void task(() => signIn(f))
            }}
          >
            <div>
              <h1>Вход в basket</h1>
              <p>Войдите в свой рабочий кабинет</p>
            </div>
            <label>
              Логин
              <div className="inputIcon">
                <UserRound />
                <input
                  required
                  name="login"
                  autoComplete="username"
                  placeholder="Введите логин"
                  defaultValue="admin"
                />
              </div>
            </label>
            <label>
              Пароль
              <div className="inputIcon">
                <LockKeyhole />
                <input
                  required
                  type={visible ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  placeholder="Введите пароль"
                  defaultValue={device.initialized ? '' : 'admin'}
                />
                <button
                  type="button"
                  className="icon"
                  onClick={() => toggle(!visible)}
                  aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </label>

            <button className="primary big">
              Войти <ArrowRight />
            </button>
            {!device.digest && (
              <div className="accessHint">
                Первый вход <b>admin</b> / <b>admin</b>
                <br />
                <small>Пароль можно изменить в профиле</small>
              </div>
            )}
          </form>
        )}
      </div>
    </main>
  )
}

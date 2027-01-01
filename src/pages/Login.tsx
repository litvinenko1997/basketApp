import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, Eye, EyeOff, UserRound, LockKeyhole, CloudOff } from 'lucide-react'
import { getDevice } from '@/shared/db/getDevice'
import { task } from '@/shared/lib/task'
import { signIn } from '@/features/auth/signIn'
import { removeAuthWhitespace } from '@/features/auth/removeAuthWhitespace'
import { Brand } from '@/shared/ui/Brand'
export function Login() {
  const device = useLiveQuery(getDevice, [])
  const [visible, toggle] = useState(false)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    const message = sessionStorage.getItem('basket.authNotice')
    if (message) {
      sessionStorage.removeItem('basket.authNotice')
      setNotice(message)
    }
  }, [])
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
            {notice && (
              <div className="notice connectionStatus danger loginNotice" role="alert">
                {notice}
              </div>
            )}
            <label>
              Логин
              <div className="inputIcon">
                <UserRound />
                <input
                  required
                  name="login"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={100}
                  onInput={(e) => {
                    e.currentTarget.value = removeAuthWhitespace(e.currentTarget.value)
                  }}
                  placeholder="Введите логин"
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
                  maxLength={128}
                  onInput={(e) => {
                    e.currentTarget.value = removeAuthWhitespace(e.currentTarget.value)
                  }}
                  placeholder="Введите пароль"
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
          </form>
        )}
      </div>
    </main>
  )
}

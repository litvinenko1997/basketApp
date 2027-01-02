import { adminLogin } from '@/types/UserAccount'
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
  const [login, setLogin] = useState('')
  const [mode, setMode] = useState('login')
  const setup = login === adminLogin && (import.meta.env.DEV ? !device?.digest : mode !== 'login')
  useEffect(() => {
    const abort = new AbortController()
    window.addEventListener('basket:setup', () => setMode('register'), { signal: abort.signal })
    return () => abort.abort()
  }, [])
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
                    setLogin(e.currentTarget.value)
                    setMode('login')
                  }}
                  placeholder="Введите логин"
                />
              </div>
            </label>
            <label>
              {setup ? 'Новый пароль администратора' : 'Пароль'}
              <div className="inputIcon">
                <LockKeyhole />
                <input
                  required
                  type={visible ? 'text' : 'password'}
                  name="password"
                  autoComplete={setup ? 'new-password' : 'current-password'}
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

            {setup && (
              <>
                <label>
                  Повторите пароль
                  <input
                    required
                    type="password"
                    name="repeat"
                    autoComplete="new-password"
                    maxLength={128}
                  />
                </label>
                <small>От 8 до 128 символов без пробелов. Единый пароль для всех устройств.</small>
                <label>
                  GitHub PAT для basketBaza
                  <input
                    required
                    type="password"
                    name="activationToken"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </label>
                <small>Подтвердите доступ к приватной базе. Сервис проверит PAT через GitHub.</small>
                <label className="check">
                  <input name="rememberToken" type="checkbox" />
                  Сохранить PAT для копий и заявок на этом устройстве
                </label>
              </>
            )}
            {login === adminLogin && !import.meta.env.DEV && (
              <>
                <input type="hidden" name="mode" value={mode} />
                <button
                  type="button"
                  className="link"
                  onClick={() => setMode(setup ? 'login' : 'reset')}
                >
                  {setup ? 'Вернуться ко входу' : 'Забыли пароль?'}
                </button>
              </>
            )}
            <button className="primary big">
              {setup ? (mode === 'reset' ? 'Сменить пароль' : 'Подтвердить доступ') : 'Войти'}{' '}
              <ArrowRight />
            </button>
          </form>
        )}
      </div>
    </main>
  )
}

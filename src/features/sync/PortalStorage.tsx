import { useEffect, useRef, useState } from 'react'
import { portalFetch } from '@/features/clients/portalFetch'

export function PortalStorage({ savedToken }: { savedToken: string }) {
  const [state, setState] = useState<{ bytes: number; github: boolean }>()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    let active = true
    void portalFetch(true, '/api/storage', {})
      .then(async (response) => {
        if (!response.ok) throw Error()
        const result = await response.json()
        if (active) setState(result)
      })
      .catch(() => {
        if (active) setNotice('Не удалось проверить хранилище заявок.')
      })
    return () => {
      active = false
    }
  }, [])
  return (
    <div className="wide stack">
      {state && (
        <>
          <strong>База заявок · {state.github ? 'GitHub · basketBaza/portal' : 'Cloudflare'}</strong>
          {!state.github && (
            <p>
              Занято {(state.bytes / 1e6).toFixed(2)} МБ из 1 ГБ.{' '}
              {state.bytes >= 800000000 ? 'Мало места. ' : ''}При подключении данные перенесутся в
              приватный репозиторий. Новые заявки будут записываться туда сразу.
            </p>
          )}
          <details>
            <summary>{state.github ? 'Заменить токен сервиса' : 'Подключить GitHub для заявок'}</summary>
            <p>
              Только для администратора. Укажите отдельный Fine-grained PAT для basketBaza с правом
              Contents на чтение и запись. Сервис Cloudflare сохранит токен в зашифрованном виде для
              работы при закрытом приложении.
            </p>
            <input
              type="password"
              autoComplete="off"
              ref={field}
              spellCheck={false}
              aria-label="Токен сервиса заявок"
              placeholder="github_pat_…"
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.preventDefault()
              }}
            />
            <div className="row wrap">
              {['Подключить отдельный PAT', 'Использовать сохранённый PAT'].map((label, i) => (
                <button
                  type="button"
                  className="tint"
                  disabled={busy || (!savedToken && i === 1)}
                  key={label}
                  onClick={async () => {
                    const token = i === 1 ? savedToken : field.current?.value.trim()
                    if (!token?.startsWith('github_pat_')) {
                      setNotice('Нужен Fine-grained PAT для basketBaza.')
                      return
                    }
                    if (
                      i === 1 &&
                      !confirm(
                        'Передать сохранённый PAT вашему сервису Cloudflare? Продолжайте только если этот PAT выдан исключительно для basketBaza.',
                      )
                    )
                      return
                    setBusy(true)
                    setNotice('Проверяем GitHub…')
                    try {
                      const response = await portalFetch(true, '/api/storage', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ token }),
                      })
                      const result = await response.json()
                      if (!response.ok || !result.github)
                        throw Error(result.error || 'Подключение не подтверждено')
                      if (field.current) field.current.value = ''
                      setState({ ...state, github: true })
                      setNotice('Готово. Основная база заявок находится в basketBaza/portal.')
                    } catch (error) {
                      setNotice(error instanceof Error ? error.message : 'Проверьте соединение')
                    } finally {
                      setBusy(false)
                    }
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </details>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
    </div>
  )
}

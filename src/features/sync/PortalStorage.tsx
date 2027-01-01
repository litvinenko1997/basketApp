import { useEffect, useState } from 'react'
import { portalFetch } from '@/features/clients/portalFetch'

export function PortalStorage({ savedToken }: { savedToken: string }) {
  const [state, setState] = useState<{ bytes: number; github: boolean }>()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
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
          <p>
            Для базы заявок используется PAT из настроек выше. Сервис Cloudflare хранит его в
            зашифрованном виде и принимает заказы при закрытой админке.
          </p>
          <div className="row wrap">
            <button
              type="button"
              className="tint"
              disabled={busy || !savedToken}
              onClick={async () => {
                const token = savedToken
                if (!token?.startsWith('github_pat_')) {
                  setNotice('Нужен Fine-grained PAT для basketBaza.')
                  return
                }
                if (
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
                  setState({ ...state, github: true })
                  setNotice('Готово. Основная база заявок находится в basketBaza/portal.')
                } catch (error) {
                  setNotice(error instanceof Error ? error.message : 'Проверьте соединение')
                } finally {
                  setBusy(false)
                }
              }}
            >
              {busy
                ? 'Проверяем…'
                : state.github
                  ? 'Обновить PAT сервиса'
                  : 'Подключить GitHub для заявок'}
            </button>
          </div>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
    </div>
  )
}

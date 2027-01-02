import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { getDevice } from '@/shared/db/getDevice'
import { useData } from '@/shared/db/useData'
import { checkRepo } from './checkRepo'
import { remoteSha } from './remoteSha'
import { portalFetch } from '@/features/clients/portalFetch'
import { task } from '@/shared/lib/task'
export function Diagnostics() {
  const device = useLiveQuery(getDevice, [])
  const { clients, syncLogs } = useData()
  const [result, display] = useState('')
  const [, refresh] = useState(0)
  useEffect(() => {
    const abort = new AbortController()
    window.addEventListener('basket:publication', () => refresh((n) => n + 1), { signal: abort.signal })
    return () => abort.abort()
  }, [])
  if (!device) return null
  const conflicts = clients.filter((c) => localStorage.getItem('conflict.basket.publication.' + c.id))
  const last = syncLogs.find((l) => l.ok && l.action.toLowerCase().includes('выгрузка'))
  return (
    <details className="panel">
      <summary>
        Диагностика и синхронизация устройств
        {conflicts.length ? ' · требуют сверки ' + conflicts.length : ''}
      </summary>
      <div className="stack">
        <small>
          Последняя выгрузка ·{' '}
          {last ? new Date(last.time).toLocaleString('ru-RU') : device.lastDay || 'нет данных'}
        </small>
        <small>
          Последняя публикация кабинетов ·{' '}
          {new Date(localStorage.getItem('basket.lastPublish') || 0).getTime()
            ? new Date(localStorage.getItem('basket.lastPublish')!).toLocaleString('ru-RU')
            : 'нет данных'}
        </small>
        <small>
          Не опубликовано кабинетов ·{' '}
          {clients.filter((c) => c.portalLogin && localStorage.getItem('basket.pending.' + c.id)).length}{' '}
          · Ожидают удаления в копиях · {device.pending?.length ?? 0} · Конфликты кабинетов ·{' '}
          {conflicts.length}
        </small>
        {localStorage.getItem('basket.publishError') && (
          <small className="warning">{localStorage.getItem('basket.publishError')}</small>
        )}
        <button
          onClick={() =>
            void task(async () => {
              display('Проверяем…')
              const checks = await Promise.allSettled([
                checkRepo(device).then(() => remoteSha(device, 'latest.json')),
                portalFetch(true, '/api/storage', {}).then(async (r) => r.ok && (await r.json()).github),
                navigator.serviceWorker?.getRegistration().then((r) => r?.pushManager.getSubscription()),
              ])
              const [git, portal, push] = checks
              display(
                [
                  'GitHub · ' +
                    (git.status === 'rejected'
                      ? 'проверьте доступ'
                      : !git.value
                        ? 'копия отсутствует'
                        : git.value === device.lastRemote
                          ? 'версия совпадает'
                          : 'версия отличается, сначала сравните копию'),
                  'Сервис · ' +
                    (portal.status === 'fulfilled' && portal.value
                      ? 'подключён к GitHub'
                      : 'проверьте подключение'),
                  'Push · ' +
                    (push.status === 'fulfilled' && push.value
                      ? 'есть подписка браузера'
                      : 'нет подписки'),
                ].join(' / '),
              )
            })
          }
        >
          Проверить сервисы
        </button>
        <small>{result}</small>
        {conflicts.map((c) => (
          <div className="stack" key={c.id}>
            <b>{c.name}</b>
            <small>{localStorage.getItem('comparison.basket.publication.' + c.id)}</small>
            <button
              onClick={() => {
                const key = 'basket.publication.' + c.id
                const version = localStorage.getItem('conflict.' + key)
                if (
                  version &&
                  confirm(
                    'После сверки с актуальной копией заменить данные кабинета «' +
                      c.name +
                      '» версией с этого устройства?',
                  )
                ) {
                  localStorage.setItem(key, version)
                  window.dispatchEvent(new Event('basket:accounts'))
                  display('Запрошена повторная синхронизация')
                }
              }}
            >
              Заменить кабинет данными устройства
            </button>
          </div>
        ))}
      </div>
    </details>
  )
}

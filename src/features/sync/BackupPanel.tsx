import { PortalStorage } from './PortalStorage'
import type { Preview } from '@/types/Preview'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useData } from '@/shared/db/useData'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { task } from '@/shared/lib/task'
import { saveGitSettings } from '@/features/sync/saveGitSettings'
import { testConnection } from '@/features/sync/testConnection'
import { uploadBackup } from '@/features/sync/uploadBackup'
import { downloadBackup } from '@/features/sync/downloadBackup'
import { fullBackup } from './fullBackup'
import { validateBackup } from '@/features/sync/validateBackup'
import { RestorePreview } from '@/features/sync/RestorePreview'
import { download } from '@/shared/lib/download'
import { day } from '@/shared/lib/day'
import { db } from '@/shared/db/db'
import {
  CloudUpload,
  CloudDownload,
  FileUp,
  Download,
  ShieldCheck,
  History,
  Trash2,
  Save,
} from 'lucide-react'
import { useEffect } from 'react'
export function BackupPanel() {
  const device = useLiveQuery(getDevice, []),
    { syncLogs } = useData()
  const [settingsChanged, change] = useState(false)
  const [replaceToken, setReplaceToken] = useState(false)
  const dirty = settingsChanged || replaceToken
  const [feedback, report] = useState<{ message: string; error?: boolean }>()
  const [preview, set] = useState<Preview>()
  const restore = useLiveQuery(() => db.settings.get('restore-point'), [])
  useEffect(() => {
    change(false)
    setReplaceToken(false)
  }, [
    device?.github.owner,
    device?.github.repo,
    device?.github.branch,
    device?.github.path,
    device?.automatic,
    device?.token,
    device?.portalKey,
  ])
  if (!device) return null
  return (
    <>
      <section className="panel stack" id="backup">
        {!!device.pending?.length && (
          <div className="notice">
            Есть удаления без синхронизации · {device.pending.length}. Проверьте подключение и выгрузите
            копию для обновления GitHub.
          </div>
        )}
        <div className="row spread wrap">
          <h2>Бэкап в GitHub</h2>
          <span className={'tag ' + (device.token ? 'green' : '')}>
            {dirty ? 'Не сохранено' : device.token ? 'Токен сохранён' : 'Нет токена'}
          </span>
        </div>
        <form
          key={JSON.stringify(device.github) + device.automatic + !!device.token + !!device.portalKey}
          className="stack"
          autoComplete="off"
          onChange={(event) => {
            if (!(
              event.target instanceof HTMLInputElement &&
              event.target.name === 'token' &&
              device.token
            ))
              change(true)
            report(undefined)
          }}
          onSubmit={(e) => {
            e.preventDefault()
            const f = e.currentTarget
            const test = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'test'
            void task(async () => {
              report({ message: test ? 'Проверяем доступ…' : 'Сохраняем…' })
              try {
                if (test) {
                  const result = await testConnection(f, device)
                  report({
                    message: result + (dirty ? ' Сохраните настройки, чтобы использовать их.' : ''),
                  })
                } else {
                  await saveGitSettings(f)
                  setReplaceToken(false)
                  change(false)
                  report({ message: 'Настройки GitHub сохранены на этом устройстве.' })
                }
              } catch (err) {
                report({ error: true, message: err instanceof Error ? err.message : 'Ошибка GitHub' })
              }
            })
          }}
        >
          <div className="fields">
            {(['owner', 'repo', 'branch', 'path'] as const).map((k, i) => (
              <label key={k}>
                {['Владелец', 'Приватный репозиторий', 'Ветка', 'Папка'][i]}
                <input required name={k} defaultValue={device.github[k]} />
              </label>
            ))}
            <div className="wide stack">
              <label htmlFor="github-token">Fine-grained PAT для резервных копий и заявок</label>
              <div className="row">
                {device.token && !replaceToken ? (
                  <input
                    id="github-token"
                    key="saved"
                    readOnly
                    value="••••••••••••••••"
                    aria-description="Токен сохранён на устройстве"
                  />
                ) : (
                  <input
                    id="github-token"
                    key="entry"
                    spellCheck={false}
                    autoCapitalize="none"
                    type="password"
                    autoComplete="new-password"
                    name="token"
                    autoFocus={replaceToken}
                    required={replaceToken}
                    placeholder={replaceToken ? 'Введите новый PAT' : 'Вставьте токен доступа'}
                  />
                )}
                {device.token && (
                  <button
                    type="button"
                    className="tint"
                    onClick={() => {
                      setReplaceToken(!replaceToken)
                      report(undefined)
                    }}
                  >
                    {replaceToken ? 'Отмена' : 'Заменить'}
                  </button>
                )}
              </div>
            </div>
            <p className="wide">
              {device.portalKey
                ? 'Сервис заявок подключён. Статусы обновляются автоматически.'
                : 'Для приёма заявок сохраните токен приватной базы basketBaza.'}
            </p>
            {device.portalKey && !import.meta.env.DEV && (
              <PortalStorage savedToken={dirty ? '' : device.token} />
            )}
          </div>
          <label className="check">
            <input name="automatic" type="checkbox" defaultChecked={device.automatic} />
            Автовыгрузка в 00:00 по времени устройства (только резервная копия)
          </label>
          <div className="row backupActions backupActionsSecondary">
            <button className="tint" value="save" title="Сохранить настройки">
              <Save />
              <span>Сохранить настройки</span>
            </button>
            <button type="submit" value="test" title="Тест соединения">
              <ShieldCheck />
              <span>Тест соединения</span>
            </button>
            {device.token && (
              <button
                type="button"
                className="danger"
                onClick={(e) => {
                  const f = e.currentTarget.form
                  if (
                    !confirm(
                      'Удалить сохранённый PAT с этого устройства и выключить автоматические копии? Токен на сервере останется без изменений.',
                    )
                  )
                    return
                  void task(async () => {
                    await updateDevice({
                      token: '',
                      portalKey: device.adminSession ?? '',
                      automatic: false,
                    })
                    f?.reset()
                    change(false)
                    report(undefined)
                  }, 'Токен удалён с устройства')
                }}
              >
                <Trash2 />
                <span>Удалить токен</span>
              </button>
            )}
          </div>
          {feedback && (
            <div role="status" className={'notice connectionStatus ' + (feedback.error ? 'danger' : '')}>
              {feedback.message}
            </div>
          )}
          {dirty && !feedback && (
            <small>Тест проверит введённые данные. Для работы с копиями сохраните настройки.</small>
          )}
        </form>
        <div className="row backupActions">
          <button
            className="primary"
            disabled={!device.token || dirty}
            onClick={() => void task(() => uploadBackup(), 'Бэкап отправлен в GitHub')}
          >
            <CloudUpload />
            Выгрузить
          </button>
          <button
            disabled={!device.token || dirty}
            onClick={() => void task(async () => set(await downloadBackup()))}
          >
            <CloudDownload />
            Загрузить
          </button>
        </div>
        <h3>Журнал синхронизации</h3>
        {!syncLogs.length ? (
          <small>Синхронизаций пока не было</small>
        ) : (
          <div>
            {syncLogs.slice(0, 5).map((l) => (
              <div className="item" key={l.id}>
                <div>
                  <b className={l.ok ? 'success' : 'danger'}>{l.action}</b>
                  <small>{l.message}</small>
                </div>
                <small>{new Date(l.time).toLocaleString('ru-RU')}</small>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="panel stack">
        <h2>Локальная копия</h2>
        <div className="row wrap">
          <button
            onClick={() =>
              void task(async () =>
                download(
                  new Blob([JSON.stringify(await fullBackup(true))], { type: 'application/json' }),
                  'basket-backup-' + day() + '.json',
                ),
              )
            }
          >
            <Download />
            Экспорт JSON
          </button>
          <label className="btn file">
            <FileUp />
            Импорт JSON
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file)
                  void task(async () =>
                    set({ snapshot: validateBackup(JSON.parse(await file.text())), sha: '' }),
                  )
                e.target.value = ''
              }}
            />
          </label>
          {restore?.id === 'restore-point' && (
            <button onClick={() => set({ snapshot: restore.snapshot, sha: '' })}>
              <History />
              Вернуть предыдущую базу
            </button>
          )}
        </div>
      </section>
      {preview && <RestorePreview preview={preview} close={() => set(undefined)} />}
    </>
  )
}

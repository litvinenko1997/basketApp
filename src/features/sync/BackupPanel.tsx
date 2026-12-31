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
import { CloudUpload, CloudDownload, FileUp, Download, ShieldCheck, History, Trash2, Save } from 'lucide-react'
import { useEffect } from 'react'
export function BackupPanel() {
  const device = useLiveQuery(getDevice, []),
    { syncLogs } = useData()
  const [dirty, change] = useState(false)
  const [feedback, report] = useState<{ message: string; error?: boolean }>()
  const [preview, set] = useState<Preview>()
  const restore = useLiveQuery(() => db.settings.get('restore-point'), [])
  useEffect(() => {
    change(false)
  }, [device?.github.owner, device?.github.repo, device?.github.branch, device?.github.path, device?.automatic])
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
          key={JSON.stringify(device.github) + device.automatic}
          className="stack"
          autoComplete="off"
          onChange={() => {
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
            <label className="wide">
              Fine-grained PAT
              <input
                spellCheck={false}
                autoCapitalize="none"
                type="password"
                autoComplete="off"
                name="token"
                placeholder={
                  device.token
                    ? 'Сохранён локально. Оставьте пустым, чтобы не менять'
                    : 'Вставьте токен доступа'
                }
              />
            </label>
          </div>
          <small>
            В{' '}
            <a
              className="link"
              href="https://github.com/settings/personal-access-tokens/new?name=basket-backup&target_name=litvinenko1997&contents=write"
              target="_blank"
              rel="noreferrer"
            >
              настройках GitHub
            </a>{' '}
            укажите владельца litvinenko1997. В Repository access выберите Only select repositories →
            basketBaza и basketApp. В Permissions добавьте Contents → Read and write. Копии и заявки
            хранятся в приватном basketBaza; временная JSON-база входов публикуется в basketApp.
            Токен хранится в браузере без шифрования. Используйте личное устройство.
          </small>
          <small className="danger">
            Временный вход через публичный JSON предназначен только для тестовых данных: логины и
            пароли видны всем. Не используйте реальные пароли или клиентские данные.
          </small>
          <label className="check">
            <input name="automatic" type="checkbox" defaultChecked={device.automatic} />
            Автовыгрузка в 00:00 по времени устройства
          </label>
          <small>
            Если браузер закрыт, выгрузка пройдёт при следующем запуске с доступом к сети. Автовыгрузка
            работает и после выхода из кабинета.
          </small>
          <small>
            Полная копия включает фото клиентов, товаров и возвратов, все PDF, заказы, оплаты, черновик,
            контакты, настройки продаж и журнал. Ключ и пароль остаются на устройстве.
          </small>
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
                  void task(async () => {
                    await updateDevice({ token: '', automatic: false })
                    f?.reset()
                    change(false)
                    report(undefined)
                  }, 'Токен удалён')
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
            disabled={!device.token}
            onClick={() => void task(() => uploadBackup(), 'Бэкап отправлен в GitHub')}
          >
            <CloudUpload />
            Выгрузить
          </button>
          <button disabled={!device.token} onClick={() => void task(async () => set(await downloadBackup()))}>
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

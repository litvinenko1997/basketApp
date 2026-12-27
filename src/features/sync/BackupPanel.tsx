import type { Preview } from '@/types/Preview'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useData } from '@/shared/db/useData'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { task } from '@/shared/lib/task'
import { saveGitSettings } from '@/features/sync/saveGitSettings'
import { checkRepo } from '@/features/sync/checkRepo'
import { uploadBackup } from '@/features/sync/uploadBackup'
import { downloadBackup } from '@/features/sync/downloadBackup'
import { exportBackupJson } from '@/features/sync/exportBackupJson'
import { validateBackup } from '@/features/sync/validateBackup'
import { RestorePreview } from '@/features/sync/RestorePreview'
import { download } from '@/shared/lib/download'
import { day } from '@/shared/lib/day'
import { db } from '@/shared/db/db'
import { CloudUpload, CloudDownload, FileUp, Download, ShieldCheck, History, Trash2 } from 'lucide-react'
export function BackupPanel() {
  const device = useLiveQuery(getDevice, []),
    { syncLogs } = useData()
  const [preview, set] = useState<Preview>()
  const restore = useLiveQuery(() => db.settings.get('restore-point'), [])
  if (!device) return null
  return (
    <>
      <section className="panel stack" id="backup">
        <div className="row spread wrap">
          <h2>Бэкап в GitHub</h2>
          <span className={'tag ' + (device.token ? 'green' : '')}>
            {device.token ? 'Токен сохранён' : 'Нет токена'}
          </span>
        </div>
        <form
          key={JSON.stringify(device.github) + device.automatic}
          className="stack"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault()
            const f = e.currentTarget
            void task(() => saveGitSettings(f), 'Настройки GitHub сохранены')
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
                type="password"
                autoComplete="new-password"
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
            Выдайте токен только для basketBaza с доступом Contents на чтение и запись. Он хранится в
            браузере без шифрования. Используйте личное устройство и отдельный профиль браузера.
          </small>
          <label className="check">
            <input name="automatic" type="checkbox" defaultChecked={device.automatic} />
            Автовыгрузка в 00:00 по времени устройства
          </label>
          <small>
            Если браузер закрыт, выгрузка пройдёт при следующем запуске с доступом к сети. Автовыгрузка
            работает и после выхода из кабинета.
          </small>
          <label className="check">
            <input type="checkbox" name="includePdf" defaultChecked={device.github.includePdf} />
            Включить файлы PDF в бэкап GitHub
          </label>
          <small>Без файлов сохраняются метаданные. PDF создаются заново при открытии из истории.</small>
          <div className="row wrap">
            <button className="tint">Сохранить настройки</button>
            <button
              type="button"
              onClick={() =>
                void task(async () => {
                  await checkRepo(await getDevice())
                }, 'Приватный репозиторий и ветка доступны')
              }
            >
              <ShieldCheck />
              Тест соединения
            </button>
            {device.token && (
              <button
                type="button"
                className="danger"
                onClick={() =>
                  void task(() => updateDevice({ token: '', automatic: false }), 'Токен удалён')
                }
              >
                <Trash2 />
                Удалить токен
              </button>
            )}
          </div>
        </form>
        <div className="row wrap">
          <button
            className="primary"
            onClick={() => void task(() => uploadBackup(), 'Бэкап отправлен в GitHub')}
          >
            <CloudUpload />
            Выгрузить бэкап
          </button>
          <button onClick={() => void task(async () => set(await downloadBackup()))}>
            <CloudDownload />
            Загрузить из репозитория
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
                  new Blob([JSON.stringify(await exportBackupJson())], { type: 'application/json' }),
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

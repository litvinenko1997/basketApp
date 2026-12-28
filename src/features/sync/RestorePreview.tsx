import type { Preview } from '@/types/Preview'
import { Modal } from '@/shared/ui/Modal'
import { useData } from '@/shared/db/useData'
import { restoreBackup } from '@/features/sync/restoreBackup'
import { task } from '@/shared/lib/task'
import { logSync } from '@/features/sync/logSync'
export function RestorePreview({ preview, close }: { preview: Preview; close: () => void }) {
  const data = useData(),
    b = preview.snapshot
  return (
    <Modal title="Восстановить данные" close={close}>
      <div className="stack">
        <p>
          Копия от {new Date(b.exportedAt).toLocaleString('ru-RU')} заменит данные этого устройства.
          Перед заменой сохранится одна локальная точка восстановления.
        </p>
        <div>
          {(['clients', 'products', 'orders', 'returns', 'syncLogs'] as const).map((key, i) => (
            <div className="item" key={key}>
              <span>{['Клиенты', 'Товары', 'Заказы', 'Возвраты', 'Записи журнала'][i]}</span>
              <b>
                {data[key].length} → {b[key].length}
              </b>
            </div>
          ))}
          <div className="item">
            Фотографии <b>{[...b.clients, ...b.products, ...b.returns].filter((v) => v.photo).length}</b>
          </div>
          <div className="item">
            Документы в копии
            <b>
              {b.invoices.length} · с PDF {b.invoices.filter((d) => d.pdf).length}
            </b>
          </div>
        </div>
        <small>
          Адрес GitHub, пароль и токен останутся на этом устройстве. После импорта файла проверьте
          настройки автовыгрузки.
        </small>
        <div className="row end">
          <button onClick={close}>Отмена</button>
          <button
            className="primary"
            onClick={() =>
              void task(
                async () => {
                  await restoreBackup(b, preview.sha)
                  await logSync('Восстановление', true, preview.sha ? 'GitHub' : 'Локальная копия')
                  close()
                },
                'База восстановлена',
                'dashboard',
              )
            }
          >
            Заменить данные
          </button>
        </div>
      </div>
    </Modal>
  )
}

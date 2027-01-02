import { useLiveQuery } from 'dexie-react-hooks'
import { useState, useEffect } from 'react'
import { db } from '@/shared/db/db'
import { task } from '@/shared/lib/task'
import { recover } from './recover'
export function Journal({ subject }: { subject?: string }) {
  const [limit, set] = useState(40)
  const history =
    useLiveQuery(
      () =>
        subject
          ? db.journal.where('subject').equals(subject).reverse().sortBy('time')
          : db.journal
              .orderBy('time')
              .reverse()
              .limit(limit + 1)
              .toArray(),
      [subject, limit],
    ) ?? []
  const trash = useLiveQuery(() => db.trash.orderBy('time').reverse().toArray(), []) ?? []
  useEffect(() => {
    void db.trash
      .where('time')
      .belowOrEqual(Date.now() - 30 * 86400000)
      .delete()
  }, [])
  return (
    <>
      {!subject && (
        <details className="panel">
          <summary>Корзина · {trash.length}</summary>
          <div className="stack">
            <small>
              30 дней на этом устройстве. После восстановления клиента выдайте доступ заново.
            </small>
            {trash.map((t) => (
              <div key={t.id} className="stack">
                <strong>{t.title}</strong>
                <small>
                  {new Date(t.time).toLocaleString('ru-RU')} · записей {t.rows.length}
                </small>
                <div className="row wrap">
                  <button
                    onClick={() => {
                      if (confirm('Восстановить запись и связанные данные?'))
                        void task(() => recover(t.id), 'Восстановлено')
                    }}
                  >
                    Восстановить
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Удалить из корзины навсегда?')) void db.trash.delete(t.id)
                    }}
                  >
                    Удалить навсегда
                  </button>
                </div>
              </div>
            ))}
          </div>
        </details>
      )}
      <details className="panel">
        <summary>{subject ? 'История изменений' : 'Журнал действий на устройстве'}</summary>
        {!history.length && <p>Записей пока нет</p>}
        {history.slice(0, limit).map((r) => (
          <p key={r.id}>
            <small>
              {new Date(r.time).toLocaleString('ru-RU')} · {r.title}
            </small>
            <br />
            {r.description}
          </p>
        ))}
        {history.length > limit && <button onClick={() => set(limit + 40)}>Показать ещё</button>}
      </details>
    </>
  )
}

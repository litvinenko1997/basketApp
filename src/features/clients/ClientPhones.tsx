import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Client } from '@/types/Client'
import { phonePositions } from './phonePositions'
export function ClientPhones({ client: c }: { client?: Client }) {
  const [rows, set] = useState((c?.phones ?? []).map((p) => ({ ...p, id: crypto.randomUUID() })))
  return (
    <div className="wide stack">
      <div className="fields">
        <label>
          Контактное лицо{!c?.source && ' *'}
          <input name="contact" required={!c?.source} defaultValue={c?.contact} />
        </label>
        <label>
          Телефон{!c?.source && ' *'}
          <input
            type="tel"
            name="phone"
            required={!c?.source || rows.length > 0}
            defaultValue={c?.phone}
            placeholder="+7 000 000-00-00"
          />
        </label>
        <label>
          Должность
          <select name="position" defaultValue={c?.position}>
            <option value="">Не указана</option>
            {[...new Set([...phonePositions, ...(c?.position ? [c.position] : [])])].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
      </div>
      {rows.map((r, i) => (
        <div className="fields phoneFields" key={r.id}>
          <label>
            Телефон {i + 2}
            <input name="extraPhone" required type="tel" defaultValue={r.phone} />
          </label>
          <label>
            Имя
            <input name="extraName" defaultValue={r.name} placeholder="Как у основного контакта" />
          </label>
          <label>
            Должность
            <select name="extraPosition" defaultValue={r.position}>
              <option value="">Не указана</option>
              {[...new Set([...phonePositions, ...(c?.position ? [c.position] : [])])].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="icon danger"
            aria-label="Убрать номер"
            onClick={() => {
              if (
                !r.phone ||
                confirm(
                  'Убрать дополнительный номер? Изменение вступит в силу после сохранения карточки.',
                )
              )
                set(rows.filter((x) => x.id !== r.id))
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      <div>
        <button
          type="button"
          onClick={() => set([...rows, { id: crypto.randomUUID(), phone: '', name: '', position: '' }])}
        >
          <Plus /> Ещё номер
        </button>
      </div>
    </div>
  )
}

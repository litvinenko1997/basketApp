import type { Client } from '@/types/Client'
import { changeStage } from './changeStage'
import { clientStages } from '@/entities/clients/clientStages'
import { task } from '@/shared/lib/task'
export function StagePicker({ client: c }: { client: Client }) {
  return (
    <select
      title="Изменить статус клиента"
      aria-label={'Статус клиента ' + c.name}
      className={
        'stageSelect ' +
        (c.stage === 'Работает'
          ? 'working'
          : ['Пауза', 'Отказ'].includes(c.stage)
            ? 'dormant'
            : 'potential')
      }
      value={c.stage}
      onChange={(e) => {
        const v = e.target.value
        void task(() => changeStage(c, v), 'Статус изменён')
      }}
    >
      {[...new Set([...clientStages, c.stage])].map((s) => (
        <option key={s}>{s}</option>
      ))}
    </select>
  )
}

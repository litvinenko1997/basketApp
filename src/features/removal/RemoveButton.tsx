import type { Removal } from '@/types/Removal'
import { Trash2 } from 'lucide-react'
import { task } from '@/shared/lib/task'
import { removeRecord } from './removeRecord'
export function RemoveButton({ kind, id }: Removal) {
  const label = {
    product: 'Удалить товар',
    client: 'Удалить клиента',
    order: 'Удалить заявку и накладную',
    return: 'Удалить возврат',
    summary: 'Удалить сводную накладную',
    statement: 'Удалить акт сверки',
  }[kind]
  const hint = {
    client: 'Исчезнут все заявки, оплаты, возвраты, контакты, фото и документы клиента.',
    order: 'Удалятся оплаты, связанные акты и сводные документы с этой заявкой.',
    return: 'Отменятся изменения долга, зачётов и склада по акту.',
    summary: 'Отдельные заказы сохранятся.',
    statement: 'Заказы, оплаты и возвраты сохранятся.',
    product: 'Снимки в проведённых накладных сохранятся.',
  }[kind]
  return (
    <button
      type="button"
      className="icon danger"
      title={label}
      aria-label={label}
      onClick={() => {
        if (
          confirm(
            label +
              '? ' +
              hint +
              '\nСклад и расчёты будут пересчитаны. Локальная точка отката очистится. Запись будет удалена из текущей и датированных копий в GitHub при подключении. История коммитов останется. Продолжить?',
          )
        )
          void task(() => removeRecord({ kind, id }))
      }}
    >
      <Trash2 />
    </button>
  )
}

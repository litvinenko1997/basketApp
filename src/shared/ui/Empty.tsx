import { Inbox } from 'lucide-react'
export function Empty({ text = 'Нет данных' }: { text?: string }) {
  return (
    <div className="empty">
      <Inbox size={29} />
      {text}
    </div>
  )
}

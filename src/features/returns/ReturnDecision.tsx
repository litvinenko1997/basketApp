import { useState } from 'react'
import { Check, XCircle } from 'lucide-react'
import { CLIENT_RETURN_REJECTION_REASONS, type ClientReturnRequest } from '@/types/ClientReturnRequest'
import { rejectClientReturn } from '@/features/clients/rejectClientReturn'
import { notify } from '@/shared/lib/notify'
import { Modal } from '@/shared/ui/Modal'

export function ReturnDecision({
  request,
  canReview,
}: {
  request: ClientReturnRequest
  canReview: boolean
}) {
  const [reason, setReason] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <div className="row decisionActions">
      {canReview && (
        <a
          className="icon primary"
          aria-label="Проверить и оформить возврат"
          title="Проверить и оформить возврат"
          href={'#/returns/new/' + request.orderId + '?clientReturn=' + encodeURIComponent(request.id)}
        >
          <Check />
        </a>
      )}
      <button
        type="button"
        className="icon danger"
        disabled={busy}
        aria-label="Отказать в возврате"
        title="Отказать в возврате"
        onClick={() => {
          setReason('')
          setError('')
        }}
      >
        <XCircle />
      </button>
      {reason !== undefined && (
        <Modal title="Отказ в возврате" close={() => setReason(undefined)}>
          <div className="stack">
            <label>
              Причина отказа
              <select
                required
                disabled={busy}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              >
                <option value="">Выберите причину отказа</option>
                {CLIENT_RETURN_REJECTION_REASONS.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            {error && <p role="alert">{error}</p>}
            <div className="row wrap">
              <button className="btn" type="button" disabled={busy} onClick={() => setReason(undefined)}>
                Отмена
              </button>
              <button
                className="btn danger"
                type="button"
                disabled={busy || !reason}
                onClick={async () => {
                  if (!reason || busy) return
                  setBusy(true)
                  try {
                    await rejectClientReturn(request.id, reason)
                    setReason(undefined)
                    window.dispatchEvent(new Event('basket:returns'))
                    notify('Заявка на возврат отклонена')
                  } catch (cause) {
                    const message =
                      cause instanceof Error ? cause.message : 'Не удалось отклонить заявку'
                    setError(message)
                    notify(message, true)
                    setBusy(false)
                  }
                }}
              >
                {busy ? 'Отправка…' : 'Подтвердить отказ'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

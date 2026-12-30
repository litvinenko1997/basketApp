import type { ReactNode } from 'react'
import { Phone } from 'lucide-react'

export function PhoneAction({
  phone,
  label = 'Позвонить',
  missingLabel = 'Телефон не указан',
  className = 'icon',
  text,
}: {
  phone?: string
  label?: string
  missingLabel?: string
  className?: string
  text?: ReactNode
}) {
  const content = (
    <>
      <Phone />
      {text}
    </>
  )
  return phone ? (
    <a
      className={className}
      href={'tel:' + phone.replace(/[^\d+]/g, '')}
      aria-label={label}
      title={label}
    >
      {content}
    </a>
  ) : (
    <button
      className={className}
      type="button"
      disabled
      aria-label={missingLabel}
      title={missingLabel}
    >
      {content}
    </button>
  )
}

import { initials } from '@/shared/lib/initials'
export function Avatar({ name, index = 0 }: { name: string; index?: number }) {
  return <span className={'avatar tone' + (index % 6)}>{initials(name) || 'А'}</span>
}

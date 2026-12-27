import { useEffect, useState } from 'react'
import { CheckCircle2, X, AlertCircle } from 'lucide-react'
export function Toast() {
  const [note, set] = useState<{ message: string; error: boolean }>()
  useEffect(() => {
    const abort = new AbortController()
    let timer: number
    window.addEventListener(
      'basket:notice',
      (e) => {
        set((e as CustomEvent).detail)
        clearTimeout(timer)
        timer = window.setTimeout(() => set(undefined), (e as CustomEvent).detail.error ? 4700 : 2100)
      },
      { signal: abort.signal },
    )
    return () => {
      abort.abort()
      clearTimeout(timer)
    }
  }, [])
  if (!note) return null
  return (
    <button
      role="alert"
      className={'toast ' + (note.error ? 'error' : '')}
      onClick={() => set(undefined)}
    >
      {note.error ? <AlertCircle /> : <CheckCircle2 />}
      {note.message}
      <X size={16} />
    </button>
  )
}

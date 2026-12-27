import type { ReactNode } from 'react'
export function Fields({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <section className="panel stack">
      {title && <h2>{title}</h2>}
      <div className="fields">{children}</div>
    </section>
  )
}

export function Sections({
  items,
  active,
  select,
}: {
  items: string[]
  active: string
  select: (v: string) => void
}) {
  return (
    <div className="sectionSwitch" role="group" aria-label="Разделы">
      {items.map((label) => (
        <button type="button" key={label} aria-pressed={active === label} onClick={() => select(label)}>
          {label}
        </button>
      ))}
    </div>
  )
}

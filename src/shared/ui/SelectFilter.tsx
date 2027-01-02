export function SelectFilter({
  label,
  allLabel = label,
  values,
  value,
  change,
}: {
  label: string
  allLabel?: string
  values: string[]
  value: string
  change: (value: string) => void
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
      <option value="">{allLabel}</option>
      {[...new Set([...values, value].filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'ru', { numeric: true }))
        .map((v) => (
          <option key={v}>{v}</option>
        ))}
    </select>
  )
}

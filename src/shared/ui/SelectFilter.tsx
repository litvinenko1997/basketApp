export function SelectFilter({
  label,
  values,
  value,
  change,
}: {
  label: string
  values: string[]
  value: string
  change: (value: string) => void
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
      <option value="">{label}</option>
      {[...new Set(values.filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'ru', { numeric: true }))
        .map((v) => (
          <option key={v}>{v}</option>
        ))}
    </select>
  )
}

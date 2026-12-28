export function MultiSelectFilter({
  label,
  options,
  selected,
  change,
}: {
  label: string
  options: string[]
  selected: string[]
  change: (values: string[]) => void
}) {
  const values = [...new Set(options.filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'ru', { numeric: true }),
  )
  return (
    <details className="multiSelectFilter" name="client-filter-options">
      <summary title={selected.join(', ') || label}>
        {selected.length === 1
          ? label + ' · ' + selected[0]
          : selected.length
            ? label + ' · ' + selected.length
            : label}
      </summary>
      <div className="multiSelectOptions">
        {values.map((option) => (
          <label className="check" key={option}>
            <input
              type="checkbox"
              checked={selected.includes(option)}
              onChange={(e) =>
                change(
                  e.target.checked
                    ? [...selected, option]
                    : selected.filter((value) => value !== option),
                )
              }
            />
            {option}
          </label>
        ))}
        {!values.length && <small>Нет вариантов</small>}
      </div>
    </details>
  )
}

import { useState } from 'react'
export function Choice({
  name,
  label,
  options,
  initial = '',
  required = false,
}: {
  name: string
  label: string
  options: string[]
  initial?: string
  required?: boolean
}) {
  const [choice, set] = useState(initial && !options.includes(initial) ? 'custom' : initial)
  return (
    <label>
      {label}
      <select
        name={choice === 'custom' ? undefined : name}
        required={required}
        value={choice}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">Выберите</option>
        {options.map((t) => (
          <option key={t}>{t}</option>
        ))}
        <option value="custom">Свой вариант</option>
      </select>
      {choice === 'custom' && (
        <input
          name={name}
          defaultValue={options.includes(initial) ? '' : initial}
          placeholder="Укажите свой вариант"
          required
        />
      )}
    </label>
  )
}

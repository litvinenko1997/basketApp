import { Search as SearchIcon } from 'lucide-react'
export function Search({
  value,
  change,
  placeholder,
}: {
  value: string
  change: (s: string) => void
  placeholder: string
}) {
  return (
    <label className="inputIcon search">
      <SearchIcon />
      <input
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  )
}

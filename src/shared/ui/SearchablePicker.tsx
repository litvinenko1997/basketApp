import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Check, ChevronDown, Search as SearchIcon } from 'lucide-react'
import { matches } from '@/shared/lib/matches'
import { searchablePickerMenuStyle } from './searchablePickerMenuStyle'

export function SearchablePicker<T>({
  label,
  value,
  options,
  disabled,
  emptyOptionLabel,
  searchPlaceholder,
  searchLabel,
  emptyMessage,
  emptyAction,
  getId,
  getOptionLabel,
  getOptionDetails,
  getSelectedLabel,
  matchesOption,
  change,
}: {
  label: string
  value: string
  options: T[]
  disabled?: boolean
  emptyOptionLabel: string
  searchPlaceholder: string
  searchLabel?: string
  emptyMessage: string
  emptyAction?: ReactNode
  getId: (option: T) => string
  getOptionLabel: (option: T) => string
  getOptionDetails?: (option: T) => string
  getSelectedLabel?: (option: T) => string
  matchesOption?: (query: string, option: T) => boolean
  change: (option: T | undefined) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({})
  const root = useRef<HTMLDivElement>(null)
  const labelId = useId()
  const valueId = useId()
  const listId = useId()
  const selected = options.find((option) => getId(option) === value)
  const filtered = options.filter((option) =>
    matchesOption
      ? matchesOption(query, option)
      : matches(query, getOptionLabel(option), getOptionDetails?.(option) ?? ''),
  )
  const triggerText = selected
    ? (getSelectedLabel?.(selected) ?? getOptionLabel(selected))
    : emptyOptionLabel

  useEffect(() => {
    if (!open) return
    const listeners = new AbortController()
    window.addEventListener(
      'resize',
      () => {
        const bounds = root.current?.getBoundingClientRect()
        if (bounds)
          setMenuStyle(searchablePickerMenuStyle(bounds, window.innerWidth, window.innerHeight))
      },
      { signal: listeners.signal },
    )
    window.addEventListener(
      'scroll',
      () => {
        const bounds = root.current?.getBoundingClientRect()
        if (bounds)
          setMenuStyle(searchablePickerMenuStyle(bounds, window.innerWidth, window.innerHeight))
      },
      { capture: true, signal: listeners.signal },
    )
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
      },
      { signal: listeners.signal },
    )
    return () => listeners.abort()
  }, [open])

  return (
    <div className="searchablePickerField">
      <span className="searchablePickerLabel" id={labelId}>
        {label}
      </span>
      <div
        className="searchablePicker"
        ref={root}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false)
        }}
      >
        <button
          type="button"
          className="searchablePickerTrigger"
          aria-labelledby={labelId}
          aria-describedby={valueId}
          aria-expanded={open}
          aria-controls={listId}
          disabled={disabled}
          onClick={(event) => {
            if (open) {
              setOpen(false)
              return
            }
            setQuery('')
            setMenuStyle(
              searchablePickerMenuStyle(
                event.currentTarget.getBoundingClientRect(),
                window.innerWidth,
                window.innerHeight,
              ),
            )
            setOpen(true)
          }}
        >
          <span id={valueId} className={selected ? '' : 'placeholder'}>
            {triggerText}
          </span>
          <ChevronDown aria-hidden="true" />
        </button>
        {open && (
          <div
            className={
              emptyAction && query.trim() && !filtered.length
                ? 'searchablePickerMenu searchablePickerMenuWithEmptyAction'
                : 'searchablePickerMenu'
            }
            id={listId}
            style={menuStyle}
          >
            <label className="inputIcon searchablePickerSearch">
              <SearchIcon aria-hidden="true" />
              <input
                autoFocus
                type="search"
                value={query}
                placeholder={searchPlaceholder}
                aria-label={searchLabel ?? 'Поиск · ' + label.replace(/\s*\*$/, '')}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div className="searchablePickerOptions" role="listbox" aria-labelledby={labelId}>
              {!query && (
                <button
                  type="button"
                  role="option"
                  aria-selected={!selected}
                  className="searchablePickerOption"
                  onClick={() => {
                    change(undefined)
                    setOpen(false)
                  }}
                >
                  <span>{emptyOptionLabel}</span>
                  {!selected && <Check aria-hidden="true" />}
                </button>
              )}
              {!filtered.length && <p className="searchablePickerEmpty">{emptyMessage}</p>}
              {filtered.map((option) => (
                <button
                  type="button"
                  role="option"
                  aria-selected={getId(option) === value}
                  className="searchablePickerOption"
                  key={getId(option)}
                  onClick={() => {
                    change(option)
                    setQuery('')
                    setOpen(false)
                  }}
                >
                  <span>
                    <b>{getOptionLabel(option)}</b>
                    {!!getOptionDetails?.(option) && <small>{getOptionDetails(option)}</small>}
                  </span>
                  {getId(option) === value && <Check aria-hidden="true" />}
                </button>
              ))}
            </div>
            {emptyAction && query.trim() && !filtered.length && emptyAction}
          </div>
        )}
      </div>
    </div>
  )
}

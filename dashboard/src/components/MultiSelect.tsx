import { useState, useRef, useEffect, useCallback } from 'react'

interface MultiSelectProps {
  options: { value: string; label: string }[]
  selected: string[]
  onChange: (selected: string[]) => void
  placeholder?: string
}

export default function MultiSelect({ options, selected, onChange, placeholder = 'Select...' }: MultiSelectProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const unselected = options.filter((o) => !selected.includes(o.value))
  const filtered = search.trim()
    ? unselected.filter((o) => o.label.toLowerCase().includes(search.toLowerCase()))
    : unselected

  const removeItem = useCallback((value: string) => {
    onChange(selected.filter((s) => s !== value))
  }, [selected, onChange])

  const addItem = useCallback((value: string) => {
    onChange([...selected, value])
    setSearch('')
    inputRef.current?.focus()
  }, [selected, onChange])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const selectedOptions = options.filter((o) => selected.includes(o.value))

  return (
    <div className="multi-select" ref={containerRef}>
      <div
        className="multi-select-trigger"
        onClick={() => { setOpen(!open); setTimeout(() => inputRef.current?.focus(), 50) }}
      >
        <div className="multi-select-tags">
          {selectedOptions.map((o) => (
            <span key={o.value} className="multi-select-tag">
              {o.label}
              <button
                type="button"
                className="multi-select-tag-remove"
                onClick={(e) => { e.stopPropagation(); removeItem(o.value) }}
              >
                &times;
              </button>
            </span>
          ))}
          <input
            ref={inputRef}
            className="multi-select-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => setOpen(true)}
            placeholder={selected.length === 0 ? placeholder : ''}
          />
        </div>
        <span className="multi-select-arrow">{open ? '▲' : '▼'}</span>
      </div>

      {open && (
        <div className="multi-select-dropdown">
          {filtered.length === 0 ? (
            <div className="multi-select-empty">
              {search ? 'No matches' : 'All companies selected'}
            </div>
          ) : (
            filtered.map((o) => (
              <div
                key={o.value}
                className="multi-select-option"
                onMouseDown={(e) => { e.preventDefault(); addItem(o.value) }}
              >
                {o.label}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}

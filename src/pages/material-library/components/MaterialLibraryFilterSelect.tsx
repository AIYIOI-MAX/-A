import { useEffect, useRef, useState } from 'react'
import type { MaterialLibraryOption } from '../types'

interface MaterialLibraryFilterSelectProps {
  value: string
  options: MaterialLibraryOption[]
  onChange: (value: string) => void
}

export default function MaterialLibraryFilterSelect({
  value,
  options,
  onChange,
}: MaterialLibraryFilterSelectProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const normalizedOptions = options.length > 0
    ? options
    : [{ value, label: value === 'all' ? '全部' : (value || '全部') }]
  const selectedLabel = normalizedOptions.find((item) => item.value === value)?.label
    ?? normalizedOptions[0]?.label
    ?? '全部'

  useEffect(() => {
    if (!open) {
      return undefined
    }

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node
      if (!containerRef.current?.contains(target)) {
        setOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div
      ref={containerRef}
      className={`material-library-filter-select ${open ? 'is-open' : ''}`}
    >
      <button
        type="button"
        className="material-library-filter-select__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="material-library-filter-select__value">{selectedLabel}</span>
        <span className="material-library-filter-select__arrow" aria-hidden="true">
          ▼
        </span>
      </button>

      {open ? (
        <div className="material-library-filter-select__menu" role="listbox">
          {normalizedOptions.map((option) => {
            const selected = option.value === value
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                className={`material-library-filter-select__option ${
                  selected ? 'is-selected' : ''
                }`}
                onClick={() => {
                  onChange(option.value)
                  setOpen(false)
                }}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

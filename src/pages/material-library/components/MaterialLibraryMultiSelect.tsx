import { useEffect, useMemo, useRef, useState } from 'react'
import { MATERIAL_LIBRARY_ALL_VALUE } from '../constants'
import type { MaterialLibraryOption } from '../types'

const DEFAULT_MULTI_SELECT_OPTIONS: MaterialLibraryOption[] = [
  { value: MATERIAL_LIBRARY_ALL_VALUE, label: '全部' },
]

interface MaterialLibraryMultiSelectProps {
  values: string[]
  options: MaterialLibraryOption[]
  onChange: (values: string[]) => void
}

function buildDisplayLabel(values: string[], options: MaterialLibraryOption[]) {
  if (values.length === 0) {
    return '全部'
  }

  const labels = options
    .filter((option) => option.value !== MATERIAL_LIBRARY_ALL_VALUE && values.includes(option.value))
    .map((option) => option.label)

  if (labels.length === 0) {
    return '全部'
  }

  if (labels.length === 1) {
    return labels[0]
  }

  return `${labels[0]} +${labels.length - 1}`
}

export default function MaterialLibraryMultiSelect({
  values,
  options,
  onChange,
}: MaterialLibraryMultiSelectProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const normalizedOptions = options.length > 0
    ? options
    : DEFAULT_MULTI_SELECT_OPTIONS
  const displayLabel = useMemo(
    () => buildDisplayLabel(values, normalizedOptions),
    [normalizedOptions, values],
  )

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

  function toggleValue(nextValue: string) {
    if (nextValue === MATERIAL_LIBRARY_ALL_VALUE) {
      onChange([])
      return
    }

    if (values.includes(nextValue)) {
      onChange(values.filter((value) => value !== nextValue))
      return
    }

    const orderedValues = normalizedOptions
      .filter(
        (option) =>
          option.value !== MATERIAL_LIBRARY_ALL_VALUE
          && (values.includes(option.value) || option.value === nextValue),
      )
      .map((option) => option.value)

    onChange(orderedValues)
  }

  return (
    <div
      ref={containerRef}
      className={`material-library-multi-select ${open ? 'is-open' : ''}`}
    >
      <button
        type="button"
        className="material-library-multi-select__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="material-library-multi-select__value">{displayLabel}</span>
        <span className="material-library-multi-select__arrow" aria-hidden="true">
          ▼
        </span>
      </button>

      {open ? (
        <div className="material-library-multi-select__menu">
          <div
            className="material-library-multi-select__options"
            role="listbox"
            aria-multiselectable="true"
          >
            {normalizedOptions.map((option) => {
            const selected = option.value === MATERIAL_LIBRARY_ALL_VALUE
              ? values.length === 0
              : values.includes(option.value)

            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                className={[
                  'material-library-multi-select__option',
                  selected ? 'is-selected' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => toggleValue(option.value)}
              >
                <span>{option.label}</span>
                <span className="material-library-multi-select__check" aria-hidden="true">
                  {selected ? '✓' : ''}
                </span>
              </button>
            )
            })}
          </div>

          <div className="material-library-multi-select__footer">
            <button
              type="button"
              className="material-library-secondary-button"
              onClick={() => setOpen(false)}
            >
              完成
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import KpiMonthPicker from './KpiMonthPicker'
import type {
  KpiFilterOption,
  KpiProgressFilters,
  KpiTargetsPayload,
} from '../types'

interface KpiProgressFiltersProps {
  filters: KpiProgressFilters
  targetsPayload: KpiTargetsPayload
  showScopeFilters?: boolean
  showReset?: boolean
  onFilterChange: <Key extends keyof KpiProgressFilters>(
    key: Key,
    value: KpiProgressFilters[Key],
  ) => void
  onReload: () => void
  onReset?: () => void
}

interface KpiFilterSelectProps {
  value: string
  options: KpiFilterOption[]
  onChange: (value: string) => void
}

function renderOptionLabel(option: KpiFilterOption | undefined, fallbackValue: string) {
  if (option?.label) {
    return option.label
  }
  if (fallbackValue === 'all') {
    return '全部'
  }
  return fallbackValue
}

function KpiFilterSelect({ value, options, onChange }: KpiFilterSelectProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const selectedOption = options.find((option) => option.value === value)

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
      className={`kpi-progress-filter-select ${open ? 'is-open' : ''}`}
    >
      <button
        type="button"
        className="kpi-progress-filter-select__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{renderOptionLabel(selectedOption, value)}</span>
        <span className="kpi-progress-filter-select__arrow" aria-hidden="true">
          ▾
        </span>
      </button>

      {open ? (
        <div className="kpi-progress-filter-select__menu" role="listbox">
          {options.map((option) => {
            const selected = option.value === value
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                className={`kpi-progress-filter-select__option ${
                  selected ? 'is-selected' : ''
                }`}
                onClick={() => {
                  onChange(option.value)
                  setOpen(false)
                }}
              >
                {renderOptionLabel(option, option.value)}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

export default function KpiProgressFilters({
  filters,
  targetsPayload,
  showScopeFilters = true,
  showReset = false,
  onFilterChange,
  onReload,
  onReset,
}: KpiProgressFiltersProps) {
  return (
    <section className="kpi-progress-toolbar kpi-progress-toolbar--inline">
      <div className="kpi-progress-toolbar__inline">
        <div className="kpi-progress-toolbar__field kpi-progress-toolbar__field--compact kpi-progress-toolbar__field--month">
          <KpiMonthPicker
            label="月份"
            value={filters.targetMonth}
            onChange={(value) => onFilterChange('targetMonth', value)}
          />
        </div>

        {showScopeFilters ? (
          <>
            <div className="kpi-progress-toolbar__field kpi-progress-toolbar__field--compact kpi-progress-toolbar__field--select">
              <span className="kpi-progress-toolbar__label">类型</span>
              <KpiFilterSelect
                value={filters.selectedType}
                options={targetsPayload.filterOptions.typeOptions}
                onChange={(value) => onFilterChange('selectedType', value)}
              />
            </div>

            <div className="kpi-progress-toolbar__field kpi-progress-toolbar__field--compact kpi-progress-toolbar__field--select">
              <span className="kpi-progress-toolbar__label">模块</span>
              <KpiFilterSelect
                value={filters.selectedModule}
                options={targetsPayload.filterOptions.moduleOptions}
                onChange={(value) => onFilterChange('selectedModule', value)}
              />
            </div>
          </>
        ) : null}

        {showReset && onReset ? (
          <button
            type="button"
            className="kpi-progress-secondary-button kpi-progress-secondary-button--active"
            onClick={onReset}
          >
            返回全组
          </button>
        ) : null}

        <button type="button" className="kpi-progress-secondary-button" onClick={onReload}>
          刷新
        </button>
      </div>
    </section>
  )
}

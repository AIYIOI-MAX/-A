import { useEffect, useRef, useState } from 'react'
import DateRangePicker from '../../../shared/date/DateRangePicker'
import {
  ALL_FILTER_VALUE,
  STATUS_FILTER_OPTIONS,
} from '../constants'
import type { OverviewFilters as OverviewFiltersState } from '../types'

type OverviewFiltersProps = {
  filters: OverviewFiltersState
  typeOptions: string[]
  moduleOptions: string[]
  onFilterChange: <Key extends keyof OverviewFiltersState>(
    key: Key,
    value: OverviewFiltersState[Key],
  ) => void
  onDateRangeChange: (value: { startDate: string; endDate: string }) => void
  onReset: () => void
  onQuery: () => void
}

function renderLabel(value: string) {
  return value === ALL_FILTER_VALUE ? '\u5168\u90e8' : value
}

type OverviewFilterSelectProps = {
  value: string
  options: readonly string[]
  onChange: (value: string) => void
}

function OverviewFilterSelect({
  value,
  options,
  onChange,
}: OverviewFilterSelectProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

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
      className={`overview-filter-select ${open ? 'is-open' : ''}`}
    >
      <button
        type="button"
        className="overview-select overview-filter-select__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{renderLabel(value)}</span>
        <span className="overview-filter-select__arrow" aria-hidden="true">
          ▾
        </span>
      </button>

      {open ? (
        <div className="overview-filter-select__menu" role="listbox">
          {options.map((item) => {
            const selected = item === value
            return (
              <button
                key={item}
                type="button"
                role="option"
                aria-selected={selected}
                className={`overview-filter-select__option ${
                  selected ? 'is-selected' : ''
                }`}
                onClick={() => {
                  onChange(item)
                  setOpen(false)
                }}
              >
                {renderLabel(item)}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

function OverviewFilters({
  filters,
  typeOptions,
  moduleOptions,
  onFilterChange,
  onDateRangeChange,
  onReset,
  onQuery,
}: OverviewFiltersProps) {
  return (
    <section className="overview-toolbar">
      <div className="overview-toolbar__group overview-toolbar__group--left">
        <div className="overview-toolbar__field">
          <span className="overview-toolbar__label">{'\u7d20\u6750\u7c7b\u578b'}</span>
          <OverviewFilterSelect
            value={filters.selectedType}
            options={typeOptions}
            onChange={(value) => onFilterChange('selectedType', value)}
          />
        </div>

        <div className="overview-toolbar__field">
          <span className="overview-toolbar__label">{'\u6a21\u5757'}</span>
          <OverviewFilterSelect
            value={filters.selectedModule}
            options={moduleOptions}
            onChange={(value) => onFilterChange('selectedModule', value)}
          />
        </div>

        <div className="overview-toolbar__field">
          <span className="overview-toolbar__label">{'\u72b6\u6001'}</span>
          <OverviewFilterSelect
            value={filters.selectedStatus}
            options={STATUS_FILTER_OPTIONS}
            onChange={(value) =>
              onFilterChange(
                'selectedStatus',
                value as OverviewFiltersState['selectedStatus'],
              )
            }
          />
        </div>

        <label className="overview-toolbar__field overview-toolbar__field--keyword">
          <span className="overview-toolbar__label">{'\u5173\u952e\u8bcd'}</span>
          <input
            className="overview-input"
            type="text"
            value={filters.keyword}
            placeholder={'\u641c\u7d22\u7d20\u6750\u540d\u79f0\u6216\u7d20\u6750 ID'}
            onChange={(event) => onFilterChange('keyword', event.target.value)}
          />
        </label>
      </div>

      <div className="overview-toolbar__group overview-toolbar__group--right">
        <div className="overview-toolbar__date-range">
          <DateRangePicker
            label={'\u7edf\u8ba1\u533a\u95f4'}
            startDate={filters.startDate}
            endDate={filters.endDate}
            onApply={onDateRangeChange}
            variant="dashboard"
          />
        </div>

        <div className="overview-toolbar__actions">
          <button
            type="button"
            className="overview-link-button"
            onClick={onReset}
          >
            {'\u91cd\u7f6e'}
          </button>
          <button
            type="button"
            className="overview-primary-button"
            onClick={onQuery}
          >
            {'\u5237\u65b0'}
          </button>
        </div>
      </div>
    </section>
  )
}

export default OverviewFilters

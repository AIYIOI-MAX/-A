import { useEffect, useMemo, useRef, useState } from 'react'

type KpiMonthPickerProps = {
  label: string
  value: string
  onChange: (value: string) => void
}

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, index) => ({
  monthIndex: index,
  label: `${String(index + 1).padStart(2, '0')}月`,
}))

function parseMonthValue(value: string) {
  const [yearText, monthText] = value.split('-')
  const year = Number(yearText)
  const monthIndex = Number(monthText) - 1

  if (!Number.isFinite(year) || !Number.isFinite(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    return null
  }

  return { year, monthIndex }
}

function formatMonthValue(year: number, monthIndex: number) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

function formatMonthLabel(value: string) {
  const parsed = parseMonthValue(value)
  if (!parsed) {
    return value || '--'
  }

  return `${parsed.year}年${String(parsed.monthIndex + 1).padStart(2, '0')}月`
}

function ChevronIcon({ direction }: { direction: 'left' | 'right' | 'down' }) {
  const path =
    direction === 'left'
      ? 'M7.5 3L4.5 6l3 3'
      : direction === 'right'
        ? 'M4.5 3L7.5 6l-3 3'
        : 'M3 4.5L6 7.5l3-3'

  return (
    <svg className="kpi-progress-month-picker__svg" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
      />
    </svg>
  )
}

export default function KpiMonthPicker({
  label,
  value,
  onChange,
}: KpiMonthPickerProps) {
  const [open, setOpen] = useState(false)
  const [displayYear, setDisplayYear] = useState(() => parseMonthValue(value)?.year ?? new Date().getFullYear())
  const containerRef = useRef<HTMLDivElement | null>(null)
  const parsedValue = useMemo(() => parseMonthValue(value), [value])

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
    <div ref={containerRef} className={`kpi-progress-month-picker ${open ? 'is-open' : ''}`}>
      <span className="kpi-progress-toolbar__label">{label}</span>

      <button
        type="button"
        className="kpi-progress-month-picker__trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          const nextOpen = !open
          if (nextOpen) {
            setDisplayYear(parseMonthValue(value)?.year ?? new Date().getFullYear())
          }
          setOpen(nextOpen)
        }}
      >
        <span>{formatMonthLabel(value)}</span>
        <span className="kpi-progress-month-picker__icon" aria-hidden="true">
          <ChevronIcon direction="down" />
        </span>
      </button>

      {open ? (
        <div className="kpi-progress-month-picker__popover" role="dialog" aria-label={label}>
          <div className="kpi-progress-month-picker__header">
            <button
              type="button"
              className="kpi-progress-month-picker__nav"
              onClick={() => setDisplayYear((current) => current - 1)}
              aria-label="上一年"
            >
              <ChevronIcon direction="left" />
            </button>

            <div className="kpi-progress-month-picker__year">{displayYear}年</div>

            <button
              type="button"
              className="kpi-progress-month-picker__nav"
              onClick={() => setDisplayYear((current) => current + 1)}
              aria-label="下一年"
            >
              <ChevronIcon direction="right" />
            </button>
          </div>

          <div className="kpi-progress-month-picker__grid">
            {MONTH_OPTIONS.map((month) => {
              const monthValue = formatMonthValue(displayYear, month.monthIndex)
              const selected = parsedValue?.year === displayYear && parsedValue.monthIndex === month.monthIndex

              return (
                <button
                  key={monthValue}
                  type="button"
                  className={`kpi-progress-month-picker__month ${selected ? 'is-selected' : ''}`}
                  onClick={() => {
                    onChange(monthValue)
                    setOpen(false)
                  }}
                >
                  {month.label}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}

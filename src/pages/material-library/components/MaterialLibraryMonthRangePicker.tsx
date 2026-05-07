import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type SetStateAction,
} from 'react'
import '../../../shared/date/datePicker.css'

type MaterialLibraryMonthRangePickerProps = {
  label: string
  startMonth: string
  endMonth: string
  minMonth?: string | null
  maxMonth?: string | null
  onApply: (value: { startMonth: string; endMonth: string }) => void
}

type MonthRangeValue = {
  startMonth: string
  endMonth: string
}

const MONTH_LABELS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

function ChevronIcon({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg
      className="material-library-month-range-picker__nav-icon"
      viewBox="0 0 12 12"
      aria-hidden="true"
    >
      <path
        d={direction === 'left' ? 'M7.5 2.5L4.5 6l3 3.5' : 'M4.5 2.5L7.5 6l-3 3.5'}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
      />
    </svg>
  )
}

function padMonth(value: number) {
  return String(value).padStart(2, '0')
}

function formatMonthValue(year: number, monthIndex: number) {
  return `${year}-${padMonth(monthIndex + 1)}`
}

function parseMonthValue(value: string) {
  const [yearText, monthText] = value.split('-')
  const year = Number(yearText)
  const monthIndex = Number(monthText) - 1

  if (!Number.isFinite(year) || !Number.isFinite(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    return null
  }

  return { year, monthIndex }
}

function formatMonthLabel(value: string) {
  const parsed = parseMonthValue(value)
  if (!parsed) {
    return '-'
  }

  return `${parsed.year}年${padMonth(parsed.monthIndex + 1)}月`
}

function normalizeRange(range: MonthRangeValue): MonthRangeValue {
  if (!range.startMonth || !range.endMonth || range.startMonth <= range.endMonth) {
    return range
  }

  return {
    startMonth: range.endMonth,
    endMonth: range.startMonth,
  }
}

function clampMonthValue(value: string, minMonth?: string | null, maxMonth?: string | null) {
  if (!value) {
    return value
  }

  if (minMonth && value < minMonth) {
    return minMonth
  }

  if (maxMonth && value > maxMonth) {
    return maxMonth
  }

  return value
}

function buildInitialRange(
  startMonth: string,
  endMonth: string,
  minMonth?: string | null,
  maxMonth?: string | null,
): MonthRangeValue {
  return normalizeRange({
    startMonth: clampMonthValue(startMonth, minMonth, maxMonth),
    endMonth: clampMonthValue(endMonth, minMonth, maxMonth),
  })
}

function getDisplayText(startMonth: string, endMonth: string) {
  if (!startMonth && !endMonth) {
    return '请选择统计月份'
  }

  if (!endMonth || startMonth === endMonth) {
    return formatMonthLabel(startMonth || endMonth)
  }

  return `${formatMonthLabel(startMonth)} 至 ${formatMonthLabel(endMonth)}`
}

function getInitialYears(range: MonthRangeValue, minMonth?: string | null, maxMonth?: string | null) {
  const startParsed = parseMonthValue(range.startMonth)
  const endParsed = parseMonthValue(range.endMonth)
  const minParsed = parseMonthValue(minMonth ?? '')
  const maxParsed = parseMonthValue(maxMonth ?? '')
  const fallbackYear = new Date().getFullYear()

  return {
    leftYear: startParsed?.year ?? minParsed?.year ?? fallbackYear,
    rightYear: endParsed?.year ?? maxParsed?.year ?? startParsed?.year ?? fallbackYear,
  }
}

export default function MaterialLibraryMonthRangePicker({
  label,
  startMonth,
  endMonth,
  minMonth,
  maxMonth,
  onApply,
}: MaterialLibraryMonthRangePickerProps) {
  const [open, setOpen] = useState(false)
  const [tempRange, setTempRange] = useState<MonthRangeValue>(() =>
    buildInitialRange(startMonth, endMonth, minMonth, maxMonth),
  )
  const initialYears = useMemo(
    () => getInitialYears(buildInitialRange(startMonth, endMonth, minMonth, maxMonth), minMonth, maxMonth),
    [endMonth, maxMonth, minMonth, startMonth],
  )
  const [leftYear, setLeftYear] = useState(initialYears.leftYear)
  const [rightYear, setRightYear] = useState(initialYears.rightYear)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties>()

  const displayText = useMemo(() => getDisplayText(startMonth, endMonth), [endMonth, startMonth])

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

  useLayoutEffect(() => {
    if (!open) {
      return undefined
    }

    function updatePopoverStyle() {
      const container = containerRef.current
      const popover = popoverRef.current
      if (!container || !popover) {
        return
      }

      const viewportPadding = 12
      const minOperableHeight = 320
      const containerRect = container.getBoundingClientRect()
      const popoverWidth = popover.offsetWidth
      const maxLeft = Math.max(viewportPadding, window.innerWidth - viewportPadding - popoverWidth)
      const nextLeft = Math.min(Math.max(containerRect.left, viewportPadding), maxLeft)
      const availableBelow = window.innerHeight - containerRect.bottom - viewportPadding
      const availableAbove = containerRect.top - viewportPadding
      const placeAbove = availableBelow < minOperableHeight && availableAbove > availableBelow
      const verticalSpace = Math.max(0, Math.floor(placeAbove ? availableAbove : availableBelow))
      const safeViewportHeight = Math.max(0, window.innerHeight - (viewportPadding * 2))
      const maxHeight = Math.min(verticalSpace, safeViewportHeight)

      setPopoverStyle({
        left: nextLeft - containerRect.left,
        right: 'auto',
        top: placeAbove ? 'auto' : 'calc(100% + 8px)',
        bottom: placeAbove ? 'calc(100% + 8px)' : 'auto',
        maxHeight,
      })
    }

    updatePopoverStyle()
    window.addEventListener('resize', updatePopoverStyle)
    window.addEventListener('scroll', updatePopoverStyle, true)

    return () => {
      window.removeEventListener('resize', updatePopoverStyle)
      window.removeEventListener('scroll', updatePopoverStyle, true)
    }
  }, [open])

  function openPopover() {
    const nextRange = buildInitialRange(startMonth, endMonth, minMonth, maxMonth)
    const nextYears = getInitialYears(nextRange, minMonth, maxMonth)
    setTempRange(nextRange)
    setLeftYear(nextYears.leftYear)
    setRightYear(nextYears.rightYear)
    setOpen(true)
  }

  function handleApply() {
    if (!tempRange.startMonth || !tempRange.endMonth) {
      return
    }

    onApply(normalizeRange(tempRange))
    setOpen(false)
  }

  function isMonthDisabled(value: string) {
    return Boolean((minMonth && value < minMonth) || (maxMonth && value > maxMonth))
  }

  function updateSelectedMonth(value: string) {
    setTempRange((current) => {
      if (!current.startMonth || (current.startMonth && current.endMonth)) {
        return {
          startMonth: value,
          endMonth: '',
        }
      }

      if (value < current.startMonth) {
        return {
          startMonth: value,
          endMonth: current.startMonth,
        }
      }

      return {
        startMonth: current.startMonth,
        endMonth: value,
      }
    })
  }

  function renderYearPanel(
    panelLabel: string,
    year: number,
    setYear: Dispatch<SetStateAction<number>>,
  ) {
    const normalizedRange = normalizeRange(tempRange)

    return (
      <div className="shared-date-picker__calendar-panel material-library-month-range-picker__panel">
        <div className="shared-date-picker__calendar-header material-library-month-range-picker__calendar-header">
          <div className="material-library-month-range-picker__calendar-heading">
            <div className="material-library-month-range-picker__panel-label">{panelLabel}</div>
            <div className="shared-date-picker__calendar-title">{year}年</div>
          </div>

          <div className="material-library-month-range-picker__calendar-actions">
            <button
              type="button"
              className="shared-date-picker__calendar-nav"
              onClick={() => setYear((current) => current - 1)}
              aria-label={`${panelLabel}上一年`}
            >
              <ChevronIcon direction="left" />
            </button>
            <button
              type="button"
              className="shared-date-picker__calendar-nav"
              onClick={() => setYear((current) => current + 1)}
              aria-label={`${panelLabel}下一年`}
            >
              <ChevronIcon direction="right" />
            </button>
          </div>
        </div>

        <div className="material-library-month-range-picker__month-grid">
          {MONTH_LABELS.map((monthLabel, monthIndex) => {
            const monthValue = formatMonthValue(year, monthIndex)
            const disabled = isMonthDisabled(monthValue)
            const selected = tempRange.startMonth === monthValue || tempRange.endMonth === monthValue
            const inRange =
              normalizedRange.startMonth
              && normalizedRange.endMonth
              && monthValue >= normalizedRange.startMonth
              && monthValue <= normalizedRange.endMonth

            return (
              <button
                key={`${panelLabel}-${monthValue}`}
                type="button"
                className={[
                  'material-library-month-range-picker__month-button',
                  selected ? 'is-selected' : '',
                  inRange ? 'is-in-range' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                disabled={disabled}
                onClick={() => updateSelectedMonth(monthValue)}
              >
                {monthLabel}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="shared-date-picker material-library-month-range-picker" ref={containerRef}>
      <span className="shared-date-picker__label">{label}</span>

      <button
        type="button"
        title={displayText}
        className={`shared-date-picker__trigger ${open ? 'is-active' : ''}`}
        onClick={() => {
          if (open) {
            setOpen(false)
          } else {
            openPopover()
          }
        }}
      >
        <span className="shared-date-picker__value">{displayText}</span>
        <span className={`shared-date-picker__arrow ${open ? 'is-open' : ''}`} aria-hidden="true">
          ▼
        </span>
      </button>

      {open ? (
        <div
          ref={popoverRef}
          className="shared-date-picker__popover material-library-month-range-picker__popover"
          style={open ? popoverStyle : undefined}
          role="dialog"
          aria-label={label}
        >
          <div className="shared-date-picker__panel">
            <div className="material-library-month-range-picker__summary">
              <div className="material-library-month-range-picker__summary-card">
                <span className="material-library-month-range-picker__summary-label">开始月份</span>
                <strong className="material-library-month-range-picker__summary-value">
                  {formatMonthLabel(tempRange.startMonth)}
                </strong>
              </div>

              <div className="material-library-month-range-picker__summary-card">
                <span className="material-library-month-range-picker__summary-label">结束月份</span>
                <strong className="material-library-month-range-picker__summary-value">
                  {formatMonthLabel(tempRange.endMonth)}
                </strong>
              </div>
            </div>

            <div className="shared-date-picker__calendar-grid material-library-month-range-picker__grid">
              {renderYearPanel('左侧面板', leftYear, setLeftYear)}
              {renderYearPanel('右侧面板', rightYear, setRightYear)}
            </div>

            <div className="shared-date-picker__footer">
              <button
                type="button"
                className="material-library-secondary-button"
                onClick={() => setOpen(false)}
              >
                取消
              </button>
              <button
                type="button"
                className="material-library-primary-button"
                onClick={handleApply}
                disabled={!tempRange.startMonth || !tempRange.endMonth}
              >
                应用
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

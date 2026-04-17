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
import './datePicker.css'
import {
  addMonths,
  buildMonthDays,
  formatDateValue,
  formatRangeText,
  getPanelMonths,
  isSameDay,
  normalizeRange,
  parseDateValue,
  toDayTimestamp,
  type SharedDateRangeValue,
} from './dateUtils'

type DateRangePickerProps = {
  label: string
  startDate: string
  endDate: string
  onApply: (value: { startDate: string; endDate: string }) => void
  secondaryButtonClassName?: string
  primaryButtonClassName?: string
}

function getMonthLabel(monthDate: Date) {
  return `${monthDate.getFullYear()}年${monthDate.getMonth() + 1}月`
}

function buildRangeValue(startDate: string, endDate: string): SharedDateRangeValue {
  return {
    startDate,
    endDate,
  }
}

function DateRangePicker({
  label,
  startDate,
  endDate,
  onApply,
  secondaryButtonClassName = 'overview-link-button',
  primaryButtonClassName = 'overview-primary-button',
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false)
  const [tempRange, setTempRange] = useState<SharedDateRangeValue>(() =>
    buildRangeValue(startDate, endDate),
  )
  const [leftMonth, setLeftMonth] = useState(() => getPanelMonths({ startDate, endDate }).leftMonth)
  const [rightMonth, setRightMonth] = useState(() => getPanelMonths({ startDate, endDate }).rightMonth)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties>()

  const rangeText = useMemo(() => formatRangeText({ startDate, endDate }), [endDate, startDate])

  useEffect(() => {
    if (open) {
      return
    }

    const nextRange = buildRangeValue(startDate, endDate)
    setTempRange(nextRange)
    const months = getPanelMonths(nextRange)
    setLeftMonth(months.leftMonth)
    setRightMonth(months.rightMonth)
  }, [endDate, open, startDate])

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

    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!open) {
      setPopoverStyle(undefined)
      return undefined
    }

    function updatePopoverStyle() {
      const container = containerRef.current
      const popover = popoverRef.current
      if (!container || !popover) {
        return
      }

      const viewportPadding = 12
      const containerRect = container.getBoundingClientRect()
      const popoverWidth = popover.offsetWidth
      const popoverHeight = popover.offsetHeight
      const maxLeft = Math.max(viewportPadding, window.innerWidth - viewportPadding - popoverWidth)
      const nextLeft = Math.min(Math.max(containerRect.left, viewportPadding), maxLeft)
      const availableBelow = window.innerHeight - containerRect.bottom - viewportPadding
      const availableAbove = containerRect.top - viewportPadding
      const placeAbove = availableBelow < popoverHeight && availableAbove > availableBelow
      const verticalSpace = Math.max(
        0,
        Math.floor(placeAbove ? availableAbove : availableBelow),
      )

      setPopoverStyle({
        left: nextLeft - containerRect.left,
        right: 'auto',
        top: placeAbove ? 'auto' : 'calc(100% + 8px)',
        bottom: placeAbove ? 'calc(100% + 8px)' : 'auto',
        maxHeight: verticalSpace,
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
    const nextRange = buildRangeValue(startDate, endDate)
    setTempRange(nextRange)
    const months = getPanelMonths(nextRange)
    setLeftMonth(months.leftMonth)
    setRightMonth(months.rightMonth)
    setOpen(true)
  }

  function handleDayClick(day: Date) {
    const dayValue = formatDateValue(day)

    setTempRange((current) => {
      if (!current.startDate || (current.startDate && current.endDate)) {
        return {
          startDate: dayValue,
          endDate: '',
        }
      }

      if (dayValue < current.startDate) {
        return {
          startDate: dayValue,
          endDate: current.startDate,
        }
      }

      return {
        startDate: current.startDate,
        endDate: dayValue,
      }
    })
  }

  function updateRangeValue(key: keyof SharedDateRangeValue, value: string) {
    setTempRange((current) => ({
      ...current,
      [key]: value,
    }))
  }

  function handleApply() {
    if (!tempRange.startDate || !tempRange.endDate) {
      return
    }

    const normalized = normalizeRange(tempRange)
    onApply({
      startDate: normalized.startDate,
      endDate: normalized.endDate,
    })
    setOpen(false)
  }

  function renderMonthPanel(
    monthDate: Date,
    side: 'left' | 'right',
    setMonth: Dispatch<SetStateAction<Date>>,
  ) {
    const monthDays = buildMonthDays(monthDate)
    const selectedStart = tempRange.startDate ? parseDateValue(tempRange.startDate) : null
    const selectedEnd = tempRange.endDate ? parseDateValue(tempRange.endDate) : null
    const selectedStartTime = selectedStart ? toDayTimestamp(selectedStart) : null
    const selectedEndTime = selectedEnd ? toDayTimestamp(selectedEnd) : null

    return (
      <div className="shared-date-picker__calendar-panel">
        <div className="shared-date-picker__calendar-header">
          <button
            type="button"
            className="shared-date-picker__calendar-nav"
            onClick={() => setMonth((current) => addMonths(current, -1))}
            aria-label={`${side === 'left' ? '左侧' : '右侧'}月份前移`}
          >
            ‹
          </button>

          <div className="shared-date-picker__calendar-title">{getMonthLabel(monthDate)}</div>

          <button
            type="button"
            className="shared-date-picker__calendar-nav"
            onClick={() => setMonth((current) => addMonths(current, 1))}
            aria-label={`${side === 'left' ? '左侧' : '右侧'}月份后移`}
          >
            ›
          </button>
        </div>

        <div className="shared-date-picker__calendar-weekdays">
          {['日', '一', '二', '三', '四', '五', '六'].map((item) => (
            <div key={item} className="shared-date-picker__calendar-weekday">
              {item}
            </div>
          ))}
        </div>

        <div className="shared-date-picker__calendar-days">
          {monthDays.map((item) => {
            const dayTime = toDayTimestamp(item.date)
            const inRange =
              item.isCurrentMonth
              && selectedStartTime !== null
              && selectedEndTime !== null
              && dayTime >= selectedStartTime
              && dayTime <= selectedEndTime
            const isBoundary =
              item.isCurrentMonth
              && ((selectedStart && isSameDay(item.date, selectedStart))
                || (selectedEnd && isSameDay(item.date, selectedEnd)))

            return (
              <button
                key={`${side}-${formatDateValue(monthDate)}-${formatDateValue(item.date)}`}
                type="button"
                className={[
                  'shared-date-picker__calendar-day',
                  item.isCurrentMonth ? '' : 'shared-date-picker__calendar-day--muted',
                  inRange ? 'shared-date-picker__calendar-day--range' : '',
                  isBoundary ? 'shared-date-picker__calendar-day--active' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => handleDayClick(item.date)}
                disabled={!item.isCurrentMonth}
              >
                {item.date.getDate()}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="shared-date-picker" ref={containerRef}>
      <span className="shared-date-picker__label">{label}</span>

      <button
        type="button"
        title={rangeText}
        className={`shared-date-picker__trigger ${open ? 'is-active' : ''}`}
        onClick={() => {
          if (open) {
            setOpen(false)
          } else {
            openPopover()
          }
        }}
      >
        <span className="shared-date-picker__value">{rangeText}</span>
        <span className={`shared-date-picker__arrow ${open ? 'is-open' : ''}`}>▼</span>
      </button>

      {open ? (
        <div
          ref={popoverRef}
          className="shared-date-picker__popover"
          style={popoverStyle}
        >
          <div className="shared-date-picker__panel">
            <div className="shared-date-picker__header">
              <div className="shared-date-picker__title">{label}</div>
              <div className="shared-date-picker__subtitle">选择开始日期和结束日期</div>
            </div>

            <div className="shared-date-picker__inputs">
              <label className="shared-date-picker__input-card">
                <span className="shared-date-picker__input-label">开始日期</span>
                <input
                  type="date"
                  className="shared-date-picker__input"
                  value={tempRange.startDate}
                  max={tempRange.endDate || undefined}
                  onChange={(event) => updateRangeValue('startDate', event.target.value)}
                />
              </label>

              <label className="shared-date-picker__input-card">
                <span className="shared-date-picker__input-label">结束日期</span>
                <input
                  type="date"
                  className="shared-date-picker__input"
                  value={tempRange.endDate}
                  min={tempRange.startDate || undefined}
                  onChange={(event) => updateRangeValue('endDate', event.target.value)}
                />
              </label>
            </div>

            <div className="shared-date-picker__calendar-grid">
              {renderMonthPanel(leftMonth, 'left', setLeftMonth)}
              {renderMonthPanel(rightMonth, 'right', setRightMonth)}
            </div>

            <div className="shared-date-picker__footer">
              <button
                type="button"
                className={secondaryButtonClassName}
                onClick={() => setOpen(false)}
              >
                取消
              </button>
              <button
                type="button"
                className={primaryButtonClassName}
                onClick={handleApply}
                disabled={!tempRange.startDate || !tempRange.endDate}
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

export default DateRangePicker

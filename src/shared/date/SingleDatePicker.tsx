import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'
import './datePicker.css'
import {
  addMonths,
  buildMonthDays,
  clampDateToRange,
  formatDateValue,
  getPanelMonths,
  isSameDay,
  parseDateValue,
  toDayTimestamp,
} from './dateUtils'

type SingleDatePickerProps = {
  label: string
  value: string
  minDate: string
  maxDate: string
  onApply: (value: string) => void
  secondaryButtonClassName?: string
  primaryButtonClassName?: string
}

function getMonthLabel(monthDate: Date) {
  return `${monthDate.getFullYear()}年${monthDate.getMonth() + 1}月`
}

function SingleDatePicker({
  label,
  value,
  minDate,
  maxDate,
  onApply,
  secondaryButtonClassName = 'overview-link-button',
  primaryButtonClassName = 'overview-primary-button',
}: SingleDatePickerProps) {
  const [open, setOpen] = useState(false)
  const [tempValue, setTempValue] = useState(value)
  const [leftMonth, setLeftMonth] = useState(() => getPanelMonths({ startDate: value, endDate: value }).leftMonth)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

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

  function openPopover() {
    const nextValue = clampDateToRange(value, minDate, maxDate) || maxDate
    setTempValue(nextValue)
    setLeftMonth(getPanelMonths({ startDate: nextValue, endDate: nextValue }).leftMonth)
    setOpen(true)
  }

  function handleApply() {
    const nextValue = clampDateToRange(inputRef.current?.value || tempValue, minDate, maxDate)
    if (!nextValue) {
      return
    }

    setTempValue(nextValue)
    onApply(nextValue)
    setOpen(false)
  }

  function renderMonthPanel(
    monthDate: Date,
    side: 'left' | 'right',
    setMonth: Dispatch<SetStateAction<Date>>,
  ) {
    const monthDays = buildMonthDays(monthDate)
    const selectedDate = tempValue ? parseDateValue(tempValue) : null
    const selectedTime = selectedDate ? toDayTimestamp(selectedDate) : null
    const minTime = minDate ? toDayTimestamp(parseDateValue(minDate)) : null
    const maxTime = maxDate ? toDayTimestamp(parseDateValue(maxDate)) : null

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
            const disabled =
              !item.isCurrentMonth
              || (minTime !== null && dayTime < minTime)
              || (maxTime !== null && dayTime > maxTime)
            const isActive =
              item.isCurrentMonth
              && selectedTime !== null
              && selectedDate
              && isSameDay(item.date, selectedDate)

            return (
              <button
                key={`${side}-${formatDateValue(monthDate)}-${formatDateValue(item.date)}`}
                type="button"
                className={[
                  'shared-date-picker__calendar-day',
                  item.isCurrentMonth ? '' : 'shared-date-picker__calendar-day--muted',
                  isActive ? 'shared-date-picker__calendar-day--active' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setTempValue(formatDateValue(item.date))}
                disabled={disabled}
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
        className={`shared-date-picker__trigger ${open ? 'is-active' : ''}`}
        onClick={() => {
          if (open) {
            setOpen(false)
          } else {
            openPopover()
          }
        }}
      >
        <span className="shared-date-picker__value">{value}</span>
        <span className={`shared-date-picker__arrow ${open ? 'is-open' : ''}`}>▼</span>
      </button>

      {open ? (
        <div className="shared-date-picker__popover shared-date-picker__popover--single">
          <div className="shared-date-picker__panel">
            <div className="shared-date-picker__header">
              <div className="shared-date-picker__title">{label}</div>
              <div className="shared-date-picker__subtitle">判定日期必须位于统计区间内</div>
            </div>

            <div className="shared-date-picker__inputs shared-date-picker__inputs--single">
              <label className="shared-date-picker__input-card">
                <span className="shared-date-picker__input-label">判定日期</span>
                <input
                  ref={inputRef}
                  type="date"
                  className="shared-date-picker__input"
                  value={tempValue}
                  min={minDate}
                  max={maxDate}
                  onInput={(event) =>
                    setTempValue(clampDateToRange(event.currentTarget.value, minDate, maxDate))
                  }
                  onChange={(event) =>
                    setTempValue(clampDateToRange(event.target.value, minDate, maxDate))
                  }
                />
              </label>
            </div>

            <div className="shared-date-picker__calendar-grid">
              {renderMonthPanel(leftMonth, 'left', setLeftMonth)}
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
                disabled={!tempValue}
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

export default SingleDatePicker

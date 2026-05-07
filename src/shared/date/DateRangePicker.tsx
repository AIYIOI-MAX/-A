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
  variant?: 'default' | 'dashboard'
}

type QuickPresetValue =
  | 'yesterday'
  | 'last3Days'
  | 'last7Days'
  | 'thisMonth'
  | 'lastMonth'
  | 'custom'

const DASHBOARD_QUICK_PRESETS: Array<{ value: QuickPresetValue; label: string }> = [
  { value: 'yesterday', label: '\u6628\u5929' },
  { value: 'last3Days', label: '\u8fd1\u4e09\u5929' },
  { value: 'last7Days', label: '\u8fd1\u4e03\u5929' },
  { value: 'thisMonth', label: '\u672c\u6708' },
  { value: 'lastMonth', label: '\u4e0a\u6708' },
  { value: 'custom', label: '\u81ea\u5b9a\u4e49' },
]

function getMonthLabel(monthDate: Date) {
  return `${monthDate.getFullYear()}年${monthDate.getMonth() + 1}月`
}

function buildRangeValue(startDate: string, endDate: string): SharedDateRangeValue {
  return {
    startDate,
    endDate,
  }
}

function buildQuickPresetRange(
  value: QuickPresetValue,
  baseRange: SharedDateRangeValue,
): SharedDateRangeValue {
  if (value === 'custom') {
    return baseRange
  }

  const today = new Date()
  const start = new Date(today)
  const end = new Date(today)

  if (value === 'yesterday') {
    start.setDate(today.getDate() - 1)
    end.setDate(today.getDate() - 1)
  }

  if (value === 'last3Days') {
    start.setDate(today.getDate() - 2)
  }

  if (value === 'last7Days') {
    start.setDate(today.getDate() - 6)
  }

  if (value === 'thisMonth') {
    start.setDate(1)
  }

  if (value === 'lastMonth') {
    start.setMonth(today.getMonth() - 1, 1)
    end.setDate(0)
  }

  return {
    startDate: formatDateValue(start),
    endDate: formatDateValue(end),
  }
}

function DateRangePicker({
  label,
  startDate,
  endDate,
  onApply,
  secondaryButtonClassName = 'overview-link-button',
  primaryButtonClassName = 'overview-primary-button',
  variant = 'default',
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false)
  const [tempRange, setTempRange] = useState<SharedDateRangeValue>(() =>
    buildRangeValue(startDate, endDate),
  )
  const [quickPreset, setQuickPreset] = useState<QuickPresetValue>('custom')
  const [leftMonth, setLeftMonth] = useState(() => getPanelMonths({ startDate, endDate }).leftMonth)
  const [rightMonth, setRightMonth] = useState(() => getPanelMonths({ startDate, endDate }).rightMonth)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties>()
  const dashboardVariant = variant === 'dashboard'

  const rangeText = useMemo(() => formatRangeText({ startDate, endDate }), [endDate, startDate])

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
    setQuickPreset('custom')
    setOpen(true)
  }

  function handleDayClick(day: Date) {
    const dayValue = formatDateValue(day)
    setQuickPreset('custom')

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
    setQuickPreset('custom')
    setTempRange((current) => ({
      ...current,
      [key]: value,
    }))
  }

  function handleQuickPresetClick(value: QuickPresetValue) {
    setQuickPreset(value)
    const nextRange = buildQuickPresetRange(value, tempRange)
    setTempRange(nextRange)
    const months = getPanelMonths(nextRange)
    setLeftMonth(months.leftMonth)
    setRightMonth(months.rightMonth)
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

  function renderCalendarGrid() {
    return (
      <div className="shared-date-picker__calendar-grid">
        {renderMonthPanel(leftMonth, 'left', setLeftMonth)}
        {renderMonthPanel(rightMonth, 'right', setRightMonth)}
      </div>
    )
  }

  function renderFooter() {
    return (
      <div className="shared-date-picker__footer">
        <button
          type="button"
          className={secondaryButtonClassName}
          aria-label={'\u53d6\u6d88'}
          onClick={() => setOpen(false)}
        >
          鍙栨秷
        </button>
        <button
          type="button"
          className={primaryButtonClassName}
          aria-label={'\u5e94\u7528'}
          onClick={handleApply}
          disabled={!tempRange.startDate || !tempRange.endDate}
        >
          搴旂敤
        </button>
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
          className={[
            'shared-date-picker__popover',
            dashboardVariant ? 'shared-date-picker__popover--dashboard' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={open ? popoverStyle : undefined}
        >
          <div
            className={[
              'shared-date-picker__panel',
              dashboardVariant ? 'shared-date-picker__panel--dashboard' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {dashboardVariant ? (
              <>
                <div className="shared-date-picker__quick-list">
                  <div className="shared-date-picker__title">{label}</div>
                  <div className="shared-date-picker__subtitle">
                    {'\u9009\u62e9\u5f53\u524d\u7edf\u8ba1\u533a\u95f4'}
                  </div>
                  {DASHBOARD_QUICK_PRESETS.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      className={[
                        'shared-date-picker__quick-button',
                        quickPreset === item.value ? 'is-active' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => handleQuickPresetClick(item.value)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="shared-date-picker__calendar-content">
                  {renderCalendarGrid()}
                  {renderFooter()}
                </div>
              </>
            ) : null}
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

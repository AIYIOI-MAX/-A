import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'
import {
  DASHBOARD_EMPTY_TYPE_OPTIONS,
  DASHBOARD_QUICK_DATE_OPTIONS,
} from '../constants'
import type {
  DashboardComparePeriodState,
  DashboardDateRange,
  DashboardTypeOption,
} from '../types'

interface DashboardFilterSectionProps {
  selectedType: string
  selectedModule: string
  typeOptions: DashboardTypeOption[]
  dateRange: DashboardDateRange
  comparePeriod: DashboardComparePeriodState
  onTypeChange: (value: string) => void
  onModuleChange: (value: string) => void
  onDateRangeChange: (value: DashboardDateRange) => void
  onComparePeriodChange: (value: DashboardComparePeriodState) => void
}

type DashboardEditorTarget = 'current' | 'compare' | null
type DashboardFilterSelectTarget = 'type' | 'module' | null

function formatDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, (month || 1) - 1, day || 1)
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function addMonths(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1)
}

function addDays(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount)
}

function isSameDay(left: Date, right: Date) {
  return formatDate(left) === formatDate(right)
}

function buildMonthDays(monthDate: Date) {
  const start = startOfMonth(monthDate)
  const startWeekday = start.getDay()
  const gridStart = new Date(start)
  gridStart.setDate(start.getDate() - startWeekday)

  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(gridStart)
    day.setDate(gridStart.getDate() + index)
    return {
      date: day,
      isCurrentMonth: day.getMonth() === monthDate.getMonth(),
    }
  })
}

function getQuickRange(value: DashboardDateRange['quickValue'], baseRange: DashboardDateRange) {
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

  if (value === 'custom') {
    return {
      quickValue: value,
      startDate: baseRange.startDate,
      endDate: baseRange.endDate,
    }
  }

  return {
    quickValue: value,
    startDate: formatDate(start),
    endDate: formatDate(end),
  }
}

function getMonthLabel(monthDate: Date) {
  return `${monthDate.getFullYear()}年${monthDate.getMonth() + 1}月`
}

function normalizeRange(range: DashboardDateRange) {
  if (range.startDate <= range.endDate) {
    return range
  }

  return {
    ...range,
    startDate: range.endDate,
    endDate: range.startDate,
  }
}

function getPanelMonths(range: Pick<DashboardDateRange, 'startDate' | 'endDate'>) {
  const normalizedRange = normalizeRange({
    quickValue: 'custom',
    startDate: range.startDate,
    endDate: range.endDate || range.startDate,
  })
  const leftMonth = startOfMonth(parseDate(normalizedRange.startDate))
  const endMonth = startOfMonth(parseDate(normalizedRange.endDate))

  if (formatDate(leftMonth) === formatDate(endMonth)) {
    return {
      leftMonth,
      rightMonth: addMonths(leftMonth, 1),
    }
  }

  return {
    leftMonth,
    rightMonth: endMonth,
  }
}

function toDayTimestamp(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function getPreviousPeriodRange(dateRange: DashboardDateRange): DashboardDateRange {
  const startDate = parseDate(dateRange.startDate)
  const endDate = parseDate(dateRange.endDate)
  const length =
    Math.floor((toDayTimestamp(endDate) - toDayTimestamp(startDate)) / 86400000) + 1
  const compareEnd = addDays(startDate, -1)
  const compareStart = addDays(compareEnd, -(length - 1))

  return {
    quickValue: 'custom',
    startDate: formatDate(compareStart),
    endDate: formatDate(compareEnd),
  }
}

function getMonthRange(monthValue: string, fallbackRange: DashboardDateRange): DashboardDateRange {
  if (!/^\d{4}-\d{2}$/.test(monthValue)) {
    return getPreviousPeriodRange(fallbackRange)
  }

  const [year, month] = monthValue.split('-').map(Number)
  const firstDay = new Date(year, month - 1, 1)
  const lastDay = new Date(year, month, 0)

  return {
    quickValue: 'custom',
    startDate: formatDate(firstDay),
    endDate: formatDate(lastDay),
  }
}

function getEffectiveCompareRange(
  comparePeriod: DashboardComparePeriodState,
  currentRange: DashboardDateRange,
): DashboardDateRange {
  if (comparePeriod.mode === 'custom') {
    if (comparePeriod.customStartDate && comparePeriod.customEndDate) {
      return normalizeRange({
        quickValue: 'custom',
        startDate: comparePeriod.customStartDate,
        endDate: comparePeriod.customEndDate,
      })
    }

    return getPreviousPeriodRange(currentRange)
  }

  if (comparePeriod.mode === 'month') {
    return getMonthRange(comparePeriod.monthValue, currentRange)
  }

  return getPreviousPeriodRange(currentRange)
}

function formatRangeText(range: DashboardDateRange) {
  if (range.startDate === range.endDate) {
    return range.startDate
  }

  return `${range.startDate} 至 ${range.endDate}`
}

function DashboardFilterSection({
  selectedType,
  selectedModule,
  typeOptions,
  dateRange,
  comparePeriod,
  onTypeChange,
  onModuleChange,
  onDateRangeChange,
  onComparePeriodChange,
}: DashboardFilterSectionProps) {
  const [activeEditor, setActiveEditor] = useState<DashboardEditorTarget>(null)
  const [activeSelect, setActiveSelect] = useState<DashboardFilterSelectTarget>(null)
  const [tempRange, setTempRange] = useState<DashboardDateRange>(dateRange)
  const [tempCompareRange, setTempCompareRange] = useState<DashboardDateRange>(
    getEffectiveCompareRange(comparePeriod, dateRange),
  )
  const [currentLeftMonth, setCurrentLeftMonth] = useState(
    getPanelMonths(dateRange).leftMonth,
  )
  const [currentRightMonth, setCurrentRightMonth] = useState(
    getPanelMonths(dateRange).rightMonth,
  )
  const [compareLeftMonth, setCompareLeftMonth] = useState(
    getPanelMonths(getEffectiveCompareRange(comparePeriod, dateRange)).leftMonth,
  )
  const [compareRightMonth, setCompareRightMonth] = useState(
    getPanelMonths(getEffectiveCompareRange(comparePeriod, dateRange)).rightMonth,
  )

  const currentPanelRef = useRef<HTMLDivElement | null>(null)
  const comparePanelRef = useRef<HTMLDivElement | null>(null)
  const typeSelectRef = useRef<HTMLDivElement | null>(null)
  const moduleSelectRef = useRef<HTMLDivElement | null>(null)

  const safeTypeOptions =
    typeOptions.length > 0 ? typeOptions : DASHBOARD_EMPTY_TYPE_OPTIONS

  const typeOption =
    safeTypeOptions.find((item) => item.value === selectedType) ?? safeTypeOptions[0]

  const currentRangeText = useMemo(() => formatRangeText(dateRange), [dateRange])
  const compareRangeText = useMemo(
    () => formatRangeText(getEffectiveCompareRange(comparePeriod, dateRange)),
    [comparePeriod, dateRange],
  )

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node

      if (
        !currentPanelRef.current?.contains(target) &&
        !comparePanelRef.current?.contains(target) &&
        !typeSelectRef.current?.contains(target) &&
        !moduleSelectRef.current?.contains(target)
      ) {
        setActiveEditor(null)
        setActiveSelect(null)
      }
    }

    if (activeEditor || activeSelect) {
      document.addEventListener('mousedown', handlePointerDown)
    }

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [activeEditor, activeSelect])

  function openCurrentEditor() {
    setActiveSelect(null)
    setTempRange(dateRange)
    const months = getPanelMonths(dateRange)
    setCurrentLeftMonth(months.leftMonth)
    setCurrentRightMonth(months.rightMonth)
    setActiveEditor('current')
  }

  function openCompareEditor() {
    setActiveSelect(null)
    const compareRange = getEffectiveCompareRange(comparePeriod, dateRange)
    setTempCompareRange(compareRange)
    const months = getPanelMonths(compareRange)
    setCompareLeftMonth(months.leftMonth)
    setCompareRightMonth(months.rightMonth)
    setActiveEditor('compare')
  }

  function handleSelectToggle(target: Exclude<DashboardFilterSelectTarget, null>) {
    setActiveEditor(null)
    setActiveSelect((current) => (current === target ? null : target))
  }

  function handleCurrentQuickChange(value: DashboardDateRange['quickValue']) {
    const nextRange = getQuickRange(value, tempRange)
    const months = getPanelMonths(nextRange)
    setTempRange(nextRange)
    setCurrentLeftMonth(months.leftMonth)
    setCurrentRightMonth(months.rightMonth)
  }

  function handleCompareQuickChange(value: DashboardDateRange['quickValue']) {
    const nextRange = getQuickRange(value, tempCompareRange)
    const months = getPanelMonths(nextRange)
    setTempCompareRange(nextRange)
    setCompareLeftMonth(months.leftMonth)
    setCompareRightMonth(months.rightMonth)
  }

  function handleDayClick(
    day: Date,
    setRange: Dispatch<SetStateAction<DashboardDateRange>>,
  ) {
    const dayValue = formatDate(day)

    setRange((current) => {
      if (!current.startDate || (current.startDate && current.endDate)) {
        return {
          quickValue: 'custom',
          startDate: dayValue,
          endDate: '',
        }
      }

      if (!current.endDate) {
        if (dayValue < current.startDate) {
          return {
            quickValue: 'custom',
            startDate: dayValue,
            endDate: current.startDate,
          }
        }

        return {
          quickValue: 'custom',
          startDate: current.startDate,
          endDate: dayValue,
        }
      }

      return current
    })
  }

  function handleApplyCurrent() {
    if (!tempRange.startDate || !tempRange.endDate) {
      return
    }

    onDateRangeChange(normalizeRange(tempRange))
    setActiveEditor(null)
  }

  function handleApplyCompare() {
    if (!tempCompareRange.startDate || !tempCompareRange.endDate) {
      return
    }

    const normalizedRange = normalizeRange(tempCompareRange)
    onComparePeriodChange({
      mode: 'custom',
      monthValue: '',
      customStartDate: normalizedRange.startDate,
      customEndDate: normalizedRange.endDate,
    })
    setActiveEditor(null)
  }

  function renderMonthPanel(
    monthDate: Date,
    side: 'left' | 'right',
    range: DashboardDateRange,
    setRange: Dispatch<SetStateAction<DashboardDateRange>>,
    setMonth: Dispatch<SetStateAction<Date>>,
  ) {
    const monthDays = buildMonthDays(monthDate)
    const selectedStart = range.startDate ? parseDate(range.startDate) : null
    const selectedEnd = range.endDate ? parseDate(range.endDate) : null
    const selectedStartTime = selectedStart ? toDayTimestamp(selectedStart) : null
    const selectedEndTime = selectedEnd ? toDayTimestamp(selectedEnd) : null

    return (
      <div className="dashboard-page__calendar-panel">
        <div className="dashboard-page__calendar-header">
          <button
            type="button"
            className="dashboard-page__calendar-nav"
            onClick={() => setMonth((current) => addMonths(current, -1))}
            aria-label={`${side === 'left' ? '左侧' : '右侧'}面板上一月`}
          >
            ‹
          </button>

          <div className="dashboard-page__calendar-title">{getMonthLabel(monthDate)}</div>

          <button
            type="button"
            className="dashboard-page__calendar-nav"
            onClick={() => setMonth((current) => addMonths(current, 1))}
            aria-label={`${side === 'left' ? '左侧' : '右侧'}面板下一月`}
          >
            ›
          </button>
        </div>

        <div className="dashboard-page__calendar-weekdays">
          {['日', '一', '二', '三', '四', '五', '六'].map((label) => (
            <div key={label} className="dashboard-page__calendar-weekday">
              {label}
            </div>
          ))}
        </div>

        <div className="dashboard-page__calendar-days">
          {monthDays.map((item) => {
            const dayTime = toDayTimestamp(item.date)
            const inRange =
              item.isCurrentMonth &&
              selectedStartTime !== null &&
              selectedEndTime !== null &&
              dayTime >= selectedStartTime &&
              dayTime <= selectedEndTime
            const isBoundary =
              item.isCurrentMonth &&
              ((selectedStart && isSameDay(item.date, selectedStart)) ||
                (selectedEnd && isSameDay(item.date, selectedEnd)))

            return (
              <button
                key={`${side}-${formatDate(monthDate)}-${formatDate(item.date)}`}
                type="button"
                onClick={() => handleDayClick(item.date, setRange)}
                disabled={!item.isCurrentMonth}
                className={`dashboard-page__calendar-day ${
                  item.isCurrentMonth ? '' : 'dashboard-page__calendar-day--muted'
                } ${inRange ? 'dashboard-page__calendar-day--range' : ''} ${
                  isBoundary ? 'dashboard-page__calendar-day--active' : ''
                }`}
              >
                {item.date.getDate()}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  function renderRangeEditor(
    title: string,
    subtitle: string,
    range: DashboardDateRange,
    setRange: Dispatch<SetStateAction<DashboardDateRange>>,
    leftMonth: Date,
    rightMonth: Date,
    setLeftMonth: Dispatch<SetStateAction<Date>>,
    setRightMonth: Dispatch<SetStateAction<Date>>,
    onQuickChange: (value: DashboardDateRange['quickValue']) => void,
    onApply: () => void,
  ) {
    return (
      <div className="dashboard-page__date-popover">
        <div className="dashboard-page__date-quick-list">
          <div className="dashboard-page__date-popover-title">{title}</div>
          <div className="dashboard-page__date-popover-subtitle">{subtitle}</div>

          {DASHBOARD_QUICK_DATE_OPTIONS.map((item) => {
            const active = range.quickValue === item.value

            return (
              <button
                key={`${title}-${item.value}`}
                type="button"
                className={`dashboard-page__date-quick-btn ${
                  active ? 'dashboard-page__date-quick-btn--active' : ''
                }`}
                onClick={() => onQuickChange(item.value)}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        <div className="dashboard-page__date-panel">
          <div className="dashboard-page__date-inputs">
            <label className="dashboard-page__date-input-card">
              <span className="dashboard-page__date-input-label">开始日期</span>
              <input
                type="date"
                value={range.startDate}
                className="dashboard-page__date-input-field"
                onChange={(event) =>
                  setRange((current) => ({
                    ...current,
                    quickValue: 'custom',
                    startDate: event.target.value,
                  }))
                }
              />
            </label>

            <div className="dashboard-page__date-input-separator">至</div>

            <label className="dashboard-page__date-input-card">
              <span className="dashboard-page__date-input-label">结束日期</span>
              <input
                type="date"
                value={range.endDate}
                className="dashboard-page__date-input-field"
                min={range.startDate || undefined}
                onChange={(event) =>
                  setRange((current) => ({
                    ...current,
                    quickValue: 'custom',
                    endDate: event.target.value,
                  }))
                }
              />
            </label>
          </div>

          <div className="dashboard-page__calendar-grid">
            {renderMonthPanel(leftMonth, 'left', range, setRange, setLeftMonth)}
            {renderMonthPanel(rightMonth, 'right', range, setRange, setRightMonth)}
          </div>

          <div className="dashboard-page__date-panel-footer">
            <button
              type="button"
              className="dashboard-page__action-btn dashboard-page__action-btn--ghost"
              onClick={() => setActiveEditor(null)}
            >
              取消
            </button>

            <button
              type="button"
              className="dashboard-page__action-btn dashboard-page__action-btn--strong"
              onClick={onApply}
              disabled={!range.startDate || !range.endDate}
            >
              应用
            </button>
          </div>
        </div>
      </div>
    )
  }

  function renderFilterSelect(
    target: Exclude<DashboardFilterSelectTarget, null>,
    label: string,
    value: string,
    options: Array<{ value: string; label: string }>,
    onChange: (value: string) => void,
  ) {
    const selectedOption = options.find((item) => item.value === value) ?? options[0]
    const open = activeSelect === target

    return (
      <div
        className={`dashboard-page__toolbar-item dashboard-page__toolbar-item--select dashboard-page__toolbar-item--${target}`}
        ref={target === 'type' ? typeSelectRef : moduleSelectRef}
      >
        <span className="dashboard-page__toolbar-item-key">{label}</span>

        <button
          type="button"
          className={`dashboard-page__filter-select-trigger ${
            open ? 'dashboard-page__filter-select-trigger--open' : ''
          }`}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => handleSelectToggle(target)}
        >
          <span className="dashboard-page__filter-select-value">
            {selectedOption?.label ?? value}
          </span>
          <span className="dashboard-page__filter-select-arrow">▼</span>
        </button>

        {open ? (
          <div className="dashboard-page__filter-select-menu" role="listbox">
            {options.map((item) => {
              const selected = item.value === value

              return (
                <button
                  key={item.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`dashboard-page__filter-select-option ${
                    selected ? 'dashboard-page__filter-select-option--selected' : ''
                  }`}
                  onClick={() => {
                    onChange(item.value)
                    setActiveSelect(null)
                  }}
                >
                  <span>{item.label}</span>
                  {selected ? (
                    <span className="dashboard-page__filter-select-check">✓</span>
                  ) : null}
                </button>
              )
            })}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <section className="dashboard-page__toolbar-section">
      <div className="dashboard-page__toolbar-bar">
        <div className="dashboard-page__toolbar-title">筛选条件</div>

        <div className="dashboard-page__toolbar-items">
          {renderFilterSelect('type', '类型', selectedType, safeTypeOptions, onTypeChange)}

          {renderFilterSelect('module', '模块', selectedModule, typeOption.modules, onModuleChange)}

          <div
            className="dashboard-page__toolbar-item dashboard-page__toolbar-item--compare-entry"
            ref={comparePanelRef}
          >
            <button
              type="button"
              className={`dashboard-page__compare-trigger ${
                activeEditor === 'compare' ? 'dashboard-page__compare-trigger--active' : ''
              }`}
              onClick={() => {
                if (activeEditor === 'compare') {
                  setActiveEditor(null)
                } else {
                  openCompareEditor()
                }
              }}
            >
              <span className="dashboard-page__compare-trigger-key">环比</span>
              <span className="dashboard-page__compare-status">{compareRangeText}</span>
              <span
                className={`dashboard-page__date-trigger-arrow ${
                  activeEditor === 'compare'
                    ? 'dashboard-page__date-trigger-arrow--open'
                    : ''
                }`}
              >
                ▼
              </span>
            </button>

            {activeEditor === 'compare'
              ? renderRangeEditor(
                  '环比日期',
                  '选择统一的环比对比区间',
                  tempCompareRange,
                  setTempCompareRange,
                  compareLeftMonth,
                  compareRightMonth,
                  setCompareLeftMonth,
                  setCompareRightMonth,
                  handleCompareQuickChange,
                  handleApplyCompare,
                )
              : null}
          </div>

          <div
            className="dashboard-page__toolbar-item dashboard-page__toolbar-item--date"
            ref={currentPanelRef}
          >
            <span className="dashboard-page__toolbar-item-key">本期</span>

            <button
              type="button"
              title={currentRangeText}
              className={`dashboard-page__date-trigger ${
                activeEditor === 'current' ? 'dashboard-page__date-trigger--active' : ''
              }`}
              onClick={() => {
                if (activeEditor === 'current') {
                  setActiveEditor(null)
                } else {
                  openCurrentEditor()
                }
              }}
            >
              <span className="dashboard-page__date-trigger-main">{currentRangeText}</span>
              <span
                className={`dashboard-page__date-trigger-arrow ${
                  activeEditor === 'current'
                    ? 'dashboard-page__date-trigger-arrow--open'
                    : ''
                }`}
              >
                ▼
              </span>
            </button>

            {activeEditor === 'current'
              ? renderRangeEditor(
                  '本期日期',
                  '选择当前统计区间',
                  tempRange,
                  setTempRange,
                  currentLeftMonth,
                  currentRightMonth,
                  setCurrentLeftMonth,
                  setCurrentRightMonth,
                  handleCurrentQuickChange,
                  handleApplyCurrent,
                )
              : null}
          </div>
        </div>
      </div>
    </section>
  )
}

export default DashboardFilterSection

export interface SharedDateRangeValue {
  startDate: string
  endDate: string
}

export interface SharedCalendarDay {
  date: Date
  isCurrentMonth: boolean
}

export function formatDateValue(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseDateValue(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, (month || 1) - 1, day || 1)
}

export function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

export function addMonths(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1)
}

export function isSameDay(left: Date, right: Date) {
  return formatDateValue(left) === formatDateValue(right)
}

export function toDayTimestamp(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export function normalizeRange(range: SharedDateRangeValue): SharedDateRangeValue {
  if (!range.startDate || !range.endDate || range.startDate <= range.endDate) {
    return range
  }

  return {
    ...range,
    startDate: range.endDate,
    endDate: range.startDate,
  }
}

export function buildMonthDays(monthDate: Date): SharedCalendarDay[] {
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

export function getPanelMonths(
  range: Pick<SharedDateRangeValue, 'startDate' | 'endDate'>,
) {
  const normalizedRange = normalizeRange({
    startDate: range.startDate,
    endDate: range.endDate || range.startDate,
  })
  const leftMonth = startOfMonth(parseDateValue(normalizedRange.startDate))
  const rightMonthCandidate = startOfMonth(parseDateValue(normalizedRange.endDate))

  if (formatDateValue(leftMonth) === formatDateValue(rightMonthCandidate)) {
    return {
      leftMonth,
      rightMonth: addMonths(leftMonth, 1),
    }
  }

  return {
    leftMonth,
    rightMonth: rightMonthCandidate,
  }
}

export function formatRangeText(
  range: Pick<SharedDateRangeValue, 'startDate' | 'endDate'>,
) {
  if (range.startDate === range.endDate) {
    return range.startDate
  }

  return `${range.startDate} 至 ${range.endDate}`
}

export function clampDateToRange(
  value: string,
  minDate?: string | null,
  maxDate?: string | null,
) {
  if (!value) {
    return value
  }

  if (minDate && value < minDate) {
    return minDate
  }

  if (maxDate && value > maxDate) {
    return maxDate
  }

  return value
}

import type { MaterialLibraryMetricSnapshot, MaterialLibraryMetricType } from '../types'

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function formatInteger(value: number | null | undefined) {
  if (!isFiniteNumber(value)) {
    return '--'
  }

  return new Intl.NumberFormat('zh-CN', {
    maximumFractionDigits: 0,
  }).format(value)
}

export function formatCurrency(value: number | null | undefined) {
  if (!isFiniteNumber(value)) {
    return '--'
  }

  return new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)
}

export function formatPercent(value: number | null | undefined, digits = 1) {
  if (!isFiniteNumber(value)) {
    return '--'
  }

  return `${(value * 100).toFixed(digits)}%`
}

export function formatRatio(value: number | null | undefined, digits = 2) {
  if (!isFiniteNumber(value)) {
    return '--'
  }

  return value.toFixed(digits)
}

export function formatMetricValue(
  value: number | null | undefined,
  type: MaterialLibraryMetricType,
) {
  switch (type) {
    case 'currency':
      return formatCurrency(value)
    case 'percent':
      return formatPercent(value)
    case 'ratio':
      return formatRatio(value)
    default:
      return formatInteger(value)
  }
}

export function formatMonthLabel(value: string) {
  if (!value || value.length < 7) {
    return '--'
  }

  return value.slice(2).replace('-', '/')
}

export function formatDateLabel(value: string | null | undefined) {
  if (!value) {
    return '--'
  }

  return value.slice(0, 10)
}

export function buildLinePath(values: Array<number | null>, width: number, height: number) {
  const points = values
    .map((value, index) => {
      if (!isFiniteNumber(value)) {
        return null
      }

      return { index, value }
    })
    .filter((point): point is { index: number; value: number } => Boolean(point))

  if (points.length === 0) {
    return ''
  }

  const numericValues = points.map((point) => point.value)
  const maxValue = Math.max(...numericValues, 0)
  const minValue = Math.min(...numericValues, 0)
  const range = maxValue - minValue || 1

  return points
    .map((point, pointIndex) => {
      const x = values.length === 1 ? width / 2 : (point.index / (values.length - 1)) * width
      const y = height - ((point.value - minValue) / range) * height
      return `${pointIndex === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`
    })
    .join(' ')
}

export function buildAreaPath(path: string, width: number, height: number) {
  if (!path) {
    return ''
  }

  return `${path} L ${width} ${height} L 0 ${height} Z`
}

export function formatSignedChange(value: number | null | undefined, type: MaterialLibraryMetricType) {
  if (!isFiniteNumber(value)) {
    return '--'
  }

  const prefix = value > 0 ? '+' : ''
  switch (type) {
    case 'currency':
      return `${prefix}${formatCurrency(value)}`
    case 'percent':
      return `${prefix}${formatPercent(value, 1)}`
    case 'ratio':
      return `${prefix}${formatRatio(value)}`
    default:
      return `${prefix}${formatInteger(value)}`
  }
}

export function calculateMetricChange(
  currentValue: number | null | undefined,
  previousValue: number | null | undefined,
) {
  if (!isFiniteNumber(currentValue) || !isFiniteNumber(previousValue)) {
    return null
  }

  return currentValue - previousValue
}

export function toDateRangeFromMonths(startMonth: string, endMonth: string) {
  const [startYear, startMonthValue] = startMonth.split('-').map(Number)
  const [endYear, endMonthValue] = endMonth.split('-').map(Number)
  const endDate = new Date(endYear, endMonthValue, 0)

  return {
    startDate: `${startYear.toString().padStart(4, '0')}-${startMonthValue.toString().padStart(2, '0')}-01`,
    endDate: `${endYear.toString().padStart(4, '0')}-${endMonthValue.toString().padStart(2, '0')}-${endDate.getDate().toString().padStart(2, '0')}`,
  }
}

export function emptyMetricSnapshot(): MaterialLibraryMetricSnapshot {
  return {
    spend: null,
    impressions: null,
    messageEntry: null,
    messageOpen: null,
    messageLead: null,
    validLead: null,
    invalidLead: null,
    duplicateLead: null,
    profileCreate: null,
    totalVisit: null,
    totalDeal: null,
    totalRevenue: null,
    threeSecondRate: null,
    completePlayRate: null,
    ctr: null,
    conversionRate: null,
    openRate: null,
    leadRate: null,
    validRate: null,
    costPerEntry: null,
    costPerOpen: null,
    costPerLead: null,
    profileCost: null,
    costPerDeal: null,
    roi: null,
  }
}

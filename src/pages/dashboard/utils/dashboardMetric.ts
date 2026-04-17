import { DASHBOARD_METRIC_OPTION_REGISTRY } from '../constants'
import type {
  DashboardMetricKey,
  DashboardMetricOption,
  DashboardTrendTone,
} from '../types'

interface DashboardRateFormatOptions {
  digits?: number
  showPositiveSign?: boolean
}

const DASHBOARD_PAGE_COMPACT_CURRENCY_KEYS = new Set<DashboardMetricKey>([
  'adCost',
  'firstRevenue',
  'repeatRevenue',
  'newRevenue',
])

export function dashboardGetMetricOption(
  key: DashboardMetricKey,
): DashboardMetricOption {
  return (
    DASHBOARD_METRIC_OPTION_REGISTRY.find((item) => item.key === key) ??
    DASHBOARD_METRIC_OPTION_REGISTRY[0]
  )
}

function getSafeNumber(value: number) {
  if (!Number.isFinite(value)) {
    return 0
  }

  if (Object.is(value, -0)) {
    return 0
  }

  return value
}

function formatMetricValueByType(
  type: DashboardMetricOption['type'],
  value: number,
): string {
  const safeValue = getSafeNumber(value)

  switch (type) {
    case 'currency':
      return `¥${safeValue.toLocaleString('zh-CN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    case 'percent':
      return `${safeValue.toFixed(2)}%`
    case 'decimal':
      return safeValue.toFixed(2)
    case 'number':
    default:
      return safeValue.toLocaleString('zh-CN', {
        maximumFractionDigits: 0,
      })
  }
}

export function dashboardFormatMetricValue(
  key: DashboardMetricKey,
  value: number,
): string {
  return formatMetricValueByType(dashboardGetMetricOption(key).type, value)
}

export function dashboardFormatDiffValue(
  key: DashboardMetricKey,
  value: number,
): string {
  const safeValue = getSafeNumber(value)
  const absoluteValue = Math.abs(safeValue)
  const prefix = safeValue > 0 ? '+' : safeValue < 0 ? '-' : ''

  return `${prefix}${dashboardFormatMetricValue(key, absoluteValue)}`
}

function formatDashboardPageCompactCurrency(value: number): string {
  const safeValue = getSafeNumber(value)

  return safeValue.toLocaleString('zh-CN', {
    maximumFractionDigits: 0,
  })
}

export function dashboardIsPageCompactCurrencyMetric(
  key: DashboardMetricKey,
): boolean {
  return DASHBOARD_PAGE_COMPACT_CURRENCY_KEYS.has(key)
}

export function dashboardFormatPageMetricValue(
  key: DashboardMetricKey,
  value: number,
): string {
  if (dashboardIsPageCompactCurrencyMetric(key)) {
    return formatDashboardPageCompactCurrency(value)
  }

  return dashboardFormatMetricValue(key, value)
}

export function dashboardFormatPageDiffValue(
  key: DashboardMetricKey,
  value: number,
): string {
  if (dashboardIsPageCompactCurrencyMetric(key)) {
    const safeValue = getSafeNumber(value)
    const absoluteValue = Math.abs(safeValue)
    const prefix = safeValue > 0 ? '+' : safeValue < 0 ? '-' : ''

    return `${prefix}${formatDashboardPageCompactCurrency(absoluteValue)}`
  }

  return dashboardFormatDiffValue(key, value)
}

export function dashboardFormatRate(
  rate: number,
  options: DashboardRateFormatOptions = {},
): string {
  const { digits = 2, showPositiveSign = false } = options
  const safeRate = getSafeNumber(rate)
  const prefix = safeRate > 0 && showPositiveSign ? '+' : ''

  return `${prefix}${safeRate.toFixed(digits)}%`
}

export function dashboardGetTrendTone(value: number): DashboardTrendTone {
  const safeValue = getSafeNumber(value)

  if (safeValue > 0) return 'up'
  if (safeValue < 0) return 'down'
  return 'flat'
}

export function dashboardGetTrendClassName(value: number): string {
  const tone = dashboardGetTrendTone(value)
  return `dashboard-page__trend dashboard-page__trend--${tone}`
}

export function dashboardClampMetricSelection<T>(
  metrics: T[],
  min: number,
  max: number,
): T[] {
  const unique = Array.from(new Set(metrics))
  if (unique.length < min) {
    return unique
  }
  return unique.slice(0, max)
}

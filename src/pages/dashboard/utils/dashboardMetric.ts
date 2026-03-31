import { DASHBOARD_METRIC_OPTIONS } from '../constants'
import type { DashboardMetricKey, DashboardMetricOption } from '../types'

export function dashboardGetMetricOption(
  key: DashboardMetricKey,
): DashboardMetricOption {
  return (
    DASHBOARD_METRIC_OPTIONS.find((item) => item.key === key) ??
    DASHBOARD_METRIC_OPTIONS[0]
  )
}

export function dashboardFormatMetricValue(
  key: DashboardMetricKey,
  value: number,
): string {
  const metric = dashboardGetMetricOption(key)

  if (!Number.isFinite(value)) {
    if (metric.type === 'percent') return '0%'
    return '0'
  }

  switch (metric.type) {
    case 'currency':
      return `¥${value.toLocaleString('zh-CN', {
        maximumFractionDigits: 0,
      })}`
    case 'percent':
      return `${value.toFixed(2)}%`
    case 'decimal':
      return value.toFixed(2)
    case 'number':
    default:
      return value.toLocaleString('zh-CN', {
        maximumFractionDigits: 0,
      })
  }
}

export function dashboardFormatDiffValue(
  key: DashboardMetricKey,
  value: number,
): string {
  const prefix = value > 0 ? '+' : ''
  return `${prefix}${dashboardFormatMetricValue(key, value)}`
}

export function dashboardFormatRate(rate: number): string {
  const safeRate = Number.isFinite(rate) ? rate : 0
  const prefix = safeRate > 0 ? '+' : ''
  return `${prefix}${safeRate.toFixed(2)}%`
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
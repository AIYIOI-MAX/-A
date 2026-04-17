import type { OverviewMetricKey } from '../types'
import { getOverviewMetricOption } from './metricCatalog'

function getSafeNumber(value: number) {
  if (!Number.isFinite(value)) {
    return 0
  }

  if (Object.is(value, -0)) {
    return 0
  }

  return value
}

export function formatCurrency(value: number) {
  return Math.round(getSafeNumber(value)).toLocaleString('zh-CN')
}

export function formatCurrencyPlain(value: number) {
  return formatCurrency(value)
}

export function formatInteger(value: number) {
  return Math.round(getSafeNumber(value)).toLocaleString('zh-CN')
}

export function formatPercent(value: number, digits = 1) {
  return `${(getSafeNumber(value) * 100).toFixed(digits)}%`
}

export function formatRatio(value: number, digits = 2) {
  return getSafeNumber(value).toFixed(digits)
}

export function formatScore(value: number | null | undefined, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  return value.toFixed(digits)
}

export function formatTotalScore(value: number | null | undefined, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  return `${value.toFixed(digits)} / 100`
}

export function formatOverviewMetricValue(
  metricKey: OverviewMetricKey,
  value: number | null | undefined,
) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  const option = getOverviewMetricOption(metricKey)
  if (option.type === 'currency') {
    return formatCurrency(value)
  }

  if (option.type === 'count') {
    return formatInteger(value)
  }

  if (option.type === 'ratio') {
    return formatRatio(value, 2)
  }

  if (metricKey === 'threeSecondRate') {
    return formatPercent(value, 0)
  }

  return formatPercent(value, 1)
}

export function formatDate(value: string | null | undefined) {
  if (!value) {
    return '--'
  }

  return value.slice(0, 10)
}

export function formatText(value: string | null | undefined) {
  if (!value) {
    return '--'
  }

  const trimmed = value.trim()
  return trimmed || '--'
}

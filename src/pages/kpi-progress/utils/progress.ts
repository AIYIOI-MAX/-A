import type { KpiProgressItem, KpiProgressPayload } from '../types'

const PACE_METRIC_KEYS = new Set([
  'adCost',
  'messageLead',
  'profileCreate',
  'firstVisit',
  'newRevenue',
])

export function hasConfiguredTarget(
  item: KpiProgressItem,
): item is KpiProgressItem & { targetValue: number } {
  return item.targetValue !== null && item.targetValue !== undefined
}

function parseMonth(targetMonth: string) {
  const [yearText, monthText] = targetMonth.split('-')
  const year = Number(yearText)
  const month = Number(monthText)

  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return null
  }

  return { year, month }
}

function getMonthProgressRatio(targetMonth: string, endDate: string) {
  const month = parseMonth(targetMonth)
  const current = new Date(endDate)

  if (!month || Number.isNaN(current.getTime())) {
    return 1
  }

  const totalDays = new Date(month.year, month.month, 0).getDate()
  const currentDay = Math.min(Math.max(current.getDate(), 1), totalDays)

  return currentDay / totalDays
}

function shouldUsePacedTarget(item: KpiProgressItem) {
  return PACE_METRIC_KEYS.has(item.metricKey)
}

export function buildExpectedTarget(
  item: KpiProgressItem,
  payload: Pick<KpiProgressPayload, 'targetMonth' | 'actualDateRange'>,
) {
  if (!hasConfiguredTarget(item)) {
    return null
  }

  if (!shouldUsePacedTarget(item)) {
    return item.targetValue
  }

  const ratio = getMonthProgressRatio(payload.targetMonth, payload.actualDateRange.endDate)
  return item.targetValue * ratio
}

export function buildProgressRate(
  item: KpiProgressItem,
  payload: Pick<KpiProgressPayload, 'targetMonth' | 'actualDateRange'>,
) {
  const expectedTarget = buildExpectedTarget(item, payload)

  if (expectedTarget === null || expectedTarget <= 0) {
    return null
  }
  if (item.actualValue === null || item.actualValue === undefined) {
    return null
  }

  if (item.goalDirection === 'lower_is_better') {
    if (item.actualValue <= 0) {
      return null
    }
    return expectedTarget / item.actualValue
  }

  return item.actualValue / expectedTarget
}

export function buildDeviationValue(
  item: KpiProgressItem,
  payload: Pick<KpiProgressPayload, 'targetMonth' | 'actualDateRange'>,
) {
  const expectedTarget = buildExpectedTarget(item, payload)

  if (expectedTarget === null || item.actualValue === null || item.actualValue === undefined) {
    return null
  }

  if (item.goalDirection === 'lower_is_better') {
    return item.actualValue - expectedTarget
  }

  return item.actualValue - expectedTarget
}

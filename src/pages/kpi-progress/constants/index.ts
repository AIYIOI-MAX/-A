import type { KpiProgressFilters, KpiTargetDraft } from '../types'

function currentMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, '0')}`
}

export function buildDefaultKpiFilters(
  overrides: Partial<KpiProgressFilters> = {},
): KpiProgressFilters {
  const sanitizedOverrides = Object.fromEntries(
    Object.entries(overrides).filter(([, value]) => value !== undefined),
  ) as Partial<KpiProgressFilters>

  return {
    targetMonth: currentMonth(),
    selectedType: 'all',
    selectedModule: 'all',
    ...sanitizedOverrides,
  }
}

export const DEFAULT_KPI_TARGET_DRAFT: KpiTargetDraft = {
  selectedType: 'all',
  selectedModule: 'all',
  metricKey: 'adCost',
  metricLabel: '消费',
  targetValue: '',
  goalDirection: 'higher_is_better',
  remark: '',
}

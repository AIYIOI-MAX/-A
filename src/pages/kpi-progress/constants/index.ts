import type { KpiProgressFilters, KpiTargetDraft } from '../types'

function currentMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, '0')}`
}

export function buildDefaultKpiFilters(): KpiProgressFilters {
  return {
    targetMonth: currentMonth(),
    selectedType: 'all',
    selectedModule: 'all',
  }
}

export const DEFAULT_KPI_TARGET_DRAFT: KpiTargetDraft = {
  selectedType: 'all',
  selectedModule: 'all',
  metricKey: 'messageLead',
  metricLabel: '私信留资',
  targetValue: '',
  goalDirection: 'higher_is_better',
  remark: '',
}

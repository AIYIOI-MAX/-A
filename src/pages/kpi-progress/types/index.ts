export interface KpiMetricOption {
  value: string
  label: string
  goalDirection: string
}

export interface KpiFilterOption {
  value: string
  label: string
}

export interface KpiTargetItem {
  id: number
  targetMonth: string
  selectedType: string
  selectedModule: string
  metricKey: string
  metricLabel: string
  targetValue: number | null
  goalDirection: string
  remark: string
  enabled: boolean
  createdAt: string | null
  updatedAt: string | null
}

export interface KpiTargetsPayload {
  targetMonth: string
  items: KpiTargetItem[]
  filterOptions: {
    typeOptions: KpiFilterOption[]
    moduleOptions: KpiFilterOption[]
  }
  metricOptions: KpiMetricOption[]
}

export interface KpiProgressItem extends KpiTargetItem {
  actualValue: number | null
  completionRate: number | null
  achievementStatus: string
}

export interface KpiProgressPayload {
  targetMonth: string
  selectedType: string
  selectedModule: string
  summary: {
    targetCount: number
    achievedCount: number
    pendingCount: number
    averageCompletionRate: number | null
  }
  items: KpiProgressItem[]
  filterOptions: {
    typeOptions: KpiFilterOption[]
    moduleOptions: KpiFilterOption[]
  }
  metricOptions: KpiMetricOption[]
  actualDateRange: {
    startDate: string
    endDate: string
  }
}

export interface KpiProgressFilters {
  targetMonth: string
  selectedType: string
  selectedModule: string
}

export type KpiMetricView = 'all' | 'unconfigured' | 'risk'

export interface KpiTargetDraft {
  selectedType: string
  selectedModule: string
  metricKey: string
  metricLabel: string
  targetValue: string
  goalDirection: string
  remark: string
}

export interface KpiTargetBatchRow {
  existingId: number | null
  metricKey: string
  metricLabel: string
  goalDirection: string
  targetValue: string
  remark: string
}

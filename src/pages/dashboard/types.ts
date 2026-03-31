export type DashboardMetricKey =
  | 'adCost'
  | 'impressions'
  | 'clicks'
  | 'fans'
  | 'messageEntry'
  | 'messageOpen'
  | 'messageLead'
  | 'groupBuyingLead'
  | 'phone400'
  | 'orders'
  | 'formSubmit'
  | 'totalLead'
  | 'newLead'
  | 'validLead'
  | 'invalidLead'
  | 'duplicateLead'
  | 'profileCreate'
  | 'addV'
  | 'repeatContact'
  | 'invalidRate'
  | 'duplicateRate'
  | 'profileCost'
  | 'visitRate'
  | 'firstVisit'
  | 'firstDeal'
  | 'dealRate'
  | 'firstRevenue'
  | 'first客单'
  | 'repeatVisit'
  | 'repeatDeal'
  | 'repeatRevenue'
  | 'newRevenue'
  | 'roi'
  | 'costPerThousand'
  | 'costPerClick'
  | 'costPerFan'
  | 'costPerEntry'
  | 'costPerOpen'
  | 'costPerPhone'
  | 'costPerLead'
  | 'costPerAddV'
  | 'costPerVisit'
  | 'clickRate'
  | 'entryRate'
  | 'openRate'
  | 'leadRate'
  | 'profileRate'
  | 'addVRate'
  | 'invalidRatio'

export type DashboardMetricType = 'number' | 'percent' | 'currency' | 'decimal'

export interface DashboardMetricOption {
  key: DashboardMetricKey
  label: string
  type: DashboardMetricType
}

export interface DashboardModuleOption {
  value: string
  label: string
}

export interface DashboardTypeOption {
  value: string
  label: string
  modules: DashboardModuleOption[]
}

export type DashboardQuickDateValue =
  | 'yesterday'
  | 'last3Days'
  | 'last7Days'
  | 'thisMonth'
  | 'lastMonth'
  | 'custom'

export interface DashboardDateRange {
  startDate: string
  endDate: string
  quickValue: DashboardQuickDateValue
}

export interface DashboardMetricValueSet {
  [key: string]: number
}

export interface DashboardSummaryCardData {
  metricKey: DashboardMetricKey
  current: number
  diff: number
  diffRate: number
}

export interface DashboardDetailRowGroup {
  current: DashboardMetricValueSet
  compare: DashboardMetricValueSet
  diff: DashboardMetricValueSet
  diffRate: DashboardMetricValueSet
}

export interface DashboardDetailModule {
  moduleKey: string
  moduleName: string
  data: DashboardDetailRowGroup
}

export interface DashboardDetailTypeBlock {
  typeKey: string
  typeName: string
  summary: DashboardDetailRowGroup
  modules: DashboardDetailModule[]
}

export type DashboardCompareMode = 'month' | 'custom'

export interface DashboardComparePeriodState {
  mode: DashboardCompareMode
  monthValue: string
  customStartDate: string
  customEndDate: string
}

export interface DashboardSummaryFilters {
  selectedType: string
  selectedModule: string
  dateRange: DashboardDateRange
  selectedSummaryMetrics: DashboardMetricKey[]
}

export interface DashboardDetailFilters {
  comparePeriod: DashboardComparePeriodState
  selectedDetailMetrics: DashboardMetricKey[]
  expandedTypeKey: string | null
}
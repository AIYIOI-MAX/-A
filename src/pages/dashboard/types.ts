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
  | 'firstVisit'
  | 'repeatVisit'
  | 'firstDeal'
  | 'repeatDeal'
  | 'firstRevenue'
  | 'repeatRevenue'
  | 'newRevenue'
  | 'profileCost'
  | 'costPerThousand'
  | 'costPerClick'
  | 'costPerFan'
  | 'costPerEntry'
  | 'costPerOpen'
  | 'costPerLead'
  | 'costPerValidLead'
  | 'costPerAddV'
  | 'costPerVisit'
  | 'clickRate'
  | 'entryRate'
  | 'openRate'
  | 'leadRate'
  | 'invalidRatio'
  | 'profileRate'
  | 'addVRate'
  | 'duplicateRate'
  | 'visitRate'
  | 'firstDealRate'
  | 'repeatDealRate'
  | 'newCustomerDealRate'
  | 'first客单'
  | 'firstUnitPrice'
  | 'repeatUnitPrice'
  | 'newCustomerUnitPrice'
  | 'roi'
  | 'repeatContact'
  | 'invalidRate'
  | 'costPerPhone'
  | 'dealRate'

export type DashboardMetricType = 'number' | 'percent' | 'currency' | 'decimal'
export type DashboardApiMode = 'live' | 'mock'
export type DashboardCompareMode = 'previous_period' | 'month' | 'custom'
export type DashboardMetricGroup =
  | '投放指标'
  | '客资指标'
  | '上门指标'
  | '成本指标'
  | '数据指标'
  | '效能指标'
export type DashboardTrendTone = 'up' | 'down' | 'flat'

export interface DashboardMetricOption {
  key: DashboardMetricKey
  label: string
  type: DashboardMetricType
  group: DashboardMetricGroup
}

export interface DashboardMetricGroupConfig {
  group: DashboardMetricGroup
  metrics: DashboardMetricOption[]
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
  compare: number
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

export interface DashboardDbCheck {
  status: 'ok' | 'partial'
  requiredTargetTables: number
  availableTargetTables: number
  existingTables?: string[]
}

export interface DashboardDateWindowPayload {
  startDate: string
  endDate: string
}

export interface DashboardMetaPayload {
  typeOptions: DashboardTypeOption[]
  apiMode: DashboardApiMode
  dbCheck: DashboardDbCheck
}

export interface DashboardSummaryCardPayload {
  metricKey: DashboardMetricKey
  value: number
  compareValue: number
  diffValue: number
  diffRate: number
}

export interface DashboardSummaryPayload {
  selectedDate: DashboardDateWindowPayload
  compareDate: DashboardDateWindowPayload
  selectedType: string
  selectedModule: string
  summaryCards: DashboardSummaryCardPayload[]
  apiMode: DashboardApiMode
  dbCheck: DashboardDbCheck
}

export interface DashboardPeriodPayload {
  periodKey: 'current' | 'compare' | 'diff' | 'diffRate'
  metrics: DashboardMetricValueSet
}

export interface DashboardDetailRowPayload {
  moduleKey: string
  moduleLabel: string
  periods: DashboardPeriodPayload[]
}

export interface DashboardTypeBlockPayload {
  typeKey: string
  typeLabel: string
  summaryPeriods: DashboardPeriodPayload[]
  rows: DashboardDetailRowPayload[]
}

export interface DashboardDetailPayload {
  selectedDate: DashboardDateWindowPayload
  compareDate: DashboardDateWindowPayload
  selectedType: string
  selectedModule: string
  typeBlocks: DashboardTypeBlockPayload[]
  apiMode: DashboardApiMode
  dbCheck: DashboardDbCheck
}

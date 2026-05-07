export type OverviewShortcutKey =
  | 'all'
  | 'highSpend'
  | 'hasLead'
  | 'hasVisit'

export type OverviewLifecycleStatus = '上线' | '下线'
export type OverviewLifecycleTag =
  | '探索'
  | '起量'
  | '稳定'
  | '衰退'
  | '复投'
  | '尝试'
  | '停止'
export type OverviewStatusFilter = 'all' | OverviewLifecycleStatus
export type OverviewTagFilter = 'all' | OverviewLifecycleTag
export type OverviewEvaluationStage = '冷启动' | '前线' | '放量'
export type OverviewSortDirection = 'asc' | 'desc'
export type OverviewMetricGroup =
  | '基础投放'
  | '私信承接'
  | '线索质量'
  | '到院成交'
  | '成本效率'
  | '播放互动'
export type OverviewMetricType = 'count' | 'currency' | 'percent' | 'ratio'
export type OverviewMetricValue = number | null
export type OverviewMetricAvailability = 'available' | 'unavailable'
export type OverviewMetricSchemeSource = 'recommended' | 'custom' | 'temporary'

export type OverviewMetricKey =
  | 'spend'
  | 'impressions'
  | 'messageEntry'
  | 'messageOpen'
  | 'messageLead'
  | 'totalLead'
  | 'newLead'
  | 'validLead'
  | 'duplicateLead'
  | 'invalidLead'
  | 'profileCreate'
  | 'addV'
  | 'firstVisit'
  | 'firstDeal'
  | 'firstRevenue'
  | 'repeatVisit'
  | 'repeatDeal'
  | 'repeatRevenue'
  | 'newRevenue'
  | 'dealUnitPrice'
  | 'roi'
  | 'play5s'
  | 'play50Percent'
  | 'completePlayRate'
  | 'ctr'
  | 'conversionRate'
  | 'entryRate'
  | 'openRate'
  | 'leadRate'
  | 'invalidRate'
  | 'validRate'
  | 'addVRate'
  | 'duplicateRate'
  | 'visitRate'
  | 'dealRate'
  | 'cpm'
  | 'clickCost'
  | 'costPerLead'
  | 'costPerValidLead'
  | 'profileCost'
  | 'costPerAddV'
  | 'costPerVisit'
  | 'costPerDeal'
  | 'threeSecondRate'

export type OverviewSortField =
  | 'finalScore'
  | 'firstOnlineDate'
  | 'lastOnlineDate'
  | OverviewMetricKey

export interface OverviewFilters {
  startDate: string
  endDate: string
  judgmentDate: string
  selectedType: string
  selectedModule: string
  selectedStatus: OverviewStatusFilter
  selectedTag: OverviewTagFilter
  keyword: string
  shortcut: OverviewShortcutKey
}

export interface OverviewFilterModuleOption {
  value: string
  label: string
}

export interface OverviewFilterTypeOption {
  value: string
  label: string
  modules: OverviewFilterModuleOption[]
}

export interface OverviewMetricSnapshot {
  spend: OverviewMetricValue
  impressions: OverviewMetricValue
  clicks: OverviewMetricValue
  cpm: OverviewMetricValue
  threeSecondRate: OverviewMetricValue
  ctr: OverviewMetricValue
  conversionRate: OverviewMetricValue
  messageLead: OverviewMetricValue
  validLead: OverviewMetricValue
  newCustomerVisit: OverviewMetricValue
  newCustomerDeal: OverviewMetricValue
  newCustomerRevenue: OverviewMetricValue
  roi: OverviewMetricValue
}

export interface OverviewTrendPoint {
  date: string
  spend: OverviewMetricValue
  threeSecondRate: OverviewMetricValue
  ctr: OverviewMetricValue
  conversionRate: OverviewMetricValue
  messageLead: OverviewMetricValue
  newCustomerDeal: OverviewMetricValue
  roi: OverviewMetricValue
}

export interface OverviewMaterialIdDetail {
  materialId: string
  spend: OverviewMetricValue
  impressions: OverviewMetricValue
  clicks: OverviewMetricValue
  cpm: OverviewMetricValue
  threeSecondRate: OverviewMetricValue
  ctr: OverviewMetricValue
  conversionRate: OverviewMetricValue
  messageLead: OverviewMetricValue
  validLead: OverviewMetricValue
  duplicateLead: OverviewMetricValue
  invalidLead: OverviewMetricValue
  profileCreate: OverviewMetricValue
  newCustomerVisit: OverviewMetricValue
  newCustomerDeal: OverviewMetricValue
  newCustomerRevenue: OverviewMetricValue
  roi: OverviewMetricValue
}

export interface OverviewScoreBreakdownItem {
  metricKey: string
  label: string
  value: number
  formattedValue: string
  score: number
  weight: number
  weightedScore: number
  weightedGap: number
  direction: 'positive' | 'negative'
  threshold60: number
  threshold80: number
  threshold100: number
  format: 'decimal' | 'percent' | 'ratio' | 'count'
}

export type OverviewHistoricalComparisonStatus = 'higher' | 'normal' | 'lower'
export type OverviewHistoricalMetricValue = OverviewMetricValue

export interface OverviewHistoricalSummary {
  spend: OverviewHistoricalMetricValue
  impressions: OverviewHistoricalMetricValue
  clicks: OverviewHistoricalMetricValue
  fans: OverviewHistoricalMetricValue
  cpm: OverviewHistoricalMetricValue
  ctr: OverviewHistoricalMetricValue
  clickCost: OverviewHistoricalMetricValue
  costPerFan: OverviewHistoricalMetricValue
  conversionRate: OverviewHistoricalMetricValue
  play3s: OverviewHistoricalMetricValue
  threeSecondRate: OverviewHistoricalMetricValue
  play5s: OverviewHistoricalMetricValue
  fiveSecondRate: OverviewHistoricalMetricValue
  play50Percent: OverviewHistoricalMetricValue
  play50Rate: OverviewHistoricalMetricValue
  completedPlay: OverviewHistoricalMetricValue
  completePlayRate: OverviewHistoricalMetricValue
  messageEntry: OverviewHistoricalMetricValue
  messageOpen: OverviewHistoricalMetricValue
  messageLead: OverviewHistoricalMetricValue
  formSubmit: OverviewHistoricalMetricValue
  groupBuyingLead: OverviewHistoricalMetricValue
  phone400: OverviewHistoricalMetricValue
  orders: OverviewHistoricalMetricValue
  entryRate: OverviewHistoricalMetricValue
  openRate: OverviewHistoricalMetricValue
  leadRate: OverviewHistoricalMetricValue
  costPerEntry: OverviewHistoricalMetricValue
  costPerOpen: OverviewHistoricalMetricValue
  costPerPhone: OverviewHistoricalMetricValue
  totalLead: OverviewHistoricalMetricValue
  newLead: OverviewHistoricalMetricValue
  validLead: OverviewHistoricalMetricValue
  duplicateLead: OverviewHistoricalMetricValue
  invalidLead: OverviewHistoricalMetricValue
  validRate: OverviewHistoricalMetricValue
  duplicateRate: OverviewHistoricalMetricValue
  invalidRate: OverviewHistoricalMetricValue
  profileCreate: OverviewHistoricalMetricValue
  profileRate: OverviewHistoricalMetricValue
  addV: OverviewHistoricalMetricValue
  addVRate: OverviewHistoricalMetricValue
  firstVisit: OverviewHistoricalMetricValue
  repeatVisit: OverviewHistoricalMetricValue
  totalVisit: OverviewHistoricalMetricValue
  newCustomerVisit: OverviewHistoricalMetricValue
  firstDeal: OverviewHistoricalMetricValue
  repeatDeal: OverviewHistoricalMetricValue
  totalDeal: OverviewHistoricalMetricValue
  newCustomerDeal: OverviewHistoricalMetricValue
  firstRevenue: OverviewHistoricalMetricValue
  repeatRevenue: OverviewHistoricalMetricValue
  totalRevenue: OverviewHistoricalMetricValue
  newCustomerRevenue: OverviewHistoricalMetricValue
  newRevenue: OverviewHistoricalMetricValue
  visitRate: OverviewHistoricalMetricValue
  dealRate: OverviewHistoricalMetricValue
  firstDealRate: OverviewHistoricalMetricValue
  repeatDealRate: OverviewHistoricalMetricValue
  newCustomerDealRate: OverviewHistoricalMetricValue
  costPerLead: OverviewHistoricalMetricValue
  costPerValidLead: OverviewHistoricalMetricValue
  profileCost: OverviewHistoricalMetricValue
  costPerAddV: OverviewHistoricalMetricValue
  costPerVisit: OverviewHistoricalMetricValue
  costPerDeal: OverviewHistoricalMetricValue
  dealUnitPrice: OverviewHistoricalMetricValue
  firstUnitPrice: OverviewHistoricalMetricValue
  repeatUnitPrice: OverviewHistoricalMetricValue
  newCustomerUnitPrice: OverviewHistoricalMetricValue
  roi: OverviewHistoricalMetricValue
  actualOnlineDays: OverviewHistoricalMetricValue
  historicalPlanCount: OverviewHistoricalMetricValue
  materialIdCount: OverviewHistoricalMetricValue
  overallRating: string
  overallReason: string
}

export type OverviewDeliveryMonitoringMetricKey =
  | Exclude<
    keyof OverviewHistoricalSummary,
    'actualOnlineDays' | 'historicalPlanCount' | 'materialIdCount' | 'overallRating' | 'overallReason'
  >
  | 'costPerMessageLead'

export interface OverviewDeliveryMonitoringTrendPoint
  extends Omit<
    OverviewHistoricalSummary,
    'actualOnlineDays' | 'historicalPlanCount' | 'materialIdCount' | 'overallRating' | 'overallReason'
  > {
  date: string
  costPerMessageLead: OverviewHistoricalMetricValue
}

export interface OverviewDeliveryMonitoring {
  firstDeliveryDate: string | null
  latestDeliveryDate: string | null
  currentRoundStartDate: string | null
  defaultDays: number
  maxLookbackDays: number
  trend: OverviewDeliveryMonitoringTrendPoint[]
}

export interface OverviewDeliveryMonitoringPlanDetailSummary {
  spend: number | null
  previousSpend: number | null
  spendChange: number | null
  spendChangeRate: number | null
  planCount: number
  activePlanCount: number
  inactivePlanCount: number
}

export interface OverviewDeliveryMonitoringPlanDetailItem {
  planId: string
  planName: string
  hasSpend: boolean
  spend: number | null
  impressions: number | null
  cpm: number | null
  ctr: number | null
  messageEntry: number | null
  messageOpen: number | null
  messageLead: number | null
  newLead: number | null
  oldLead: number | null
  invalidLead: number | null
  validLead: number | null
  costPerOpen: number | null
  costPerMessageLead: number | null
  costPerValidLead: number | null
}

export interface OverviewDeliveryMonitoringPlanDetail {
  date: string
  summary: OverviewDeliveryMonitoringPlanDetailSummary
  plans: OverviewDeliveryMonitoringPlanDetailItem[]
}

export interface OverviewHistoricalComparisonItem {
  currentValue: OverviewMetricValue
  historicalAverageValue: OverviewMetricValue
  deltaRate: OverviewMetricValue
  status: OverviewHistoricalComparisonStatus
}

export interface OverviewHistoricalComparison {
  ctr: OverviewHistoricalComparisonItem
  conversionRate: OverviewHistoricalComparisonItem
  messageLead: OverviewHistoricalComparisonItem
  validLead: OverviewHistoricalComparisonItem
  newCustomerVisit: OverviewHistoricalComparisonItem
  newCustomerDeal: OverviewHistoricalComparisonItem
  roi: OverviewHistoricalComparisonItem
  overallConclusion: string
}

export interface OverviewMaterialDiagnosis {
  currentBottleneck: string
  currentTrendLabel: string
  fatigueLabel: string
  frontDiagnosisLabel: string
  frontDiagnosisText: string
  midDiagnosisLabel: string
  midDiagnosisText: string
  backDiagnosisLabel: string
  backDiagnosisText: string
  actionSuggestion: string
  actionReason: string
  evidenceList: string[]
}

export interface OverviewMetricOption {
  key: OverviewMetricKey
  label: string
  group: OverviewMetricGroup
  type: OverviewMetricType
  minWidth: number
  availability: OverviewMetricAvailability
  availabilityNote?: string
}

export interface OverviewMetricScheme {
  id: string
  name: string
  selectedMetrics: OverviewMetricKey[]
  isDefault: boolean
  source: OverviewMetricSchemeSource
  createdAt: string
  updatedAt: string
}

export interface OverviewMetricSchemeStorage {
  version: 3
  activeSchemeId: string
  customSchemes: OverviewMetricScheme[]
}

export interface OverviewMaterialRecord {
  canonicalMaterialName: string
  primaryMaterialName: string
  materialIdCount: number
  typeName: string | null
  moduleName: string | null
  firstOnlineDate: string | null
  lastOnlineDate: string | null
  status: OverviewLifecycleStatus
  tag: OverviewLifecycleTag
  tagHoverReason: string
  decisionAction: string
  decisionConclusion: string
  evaluationStage: OverviewEvaluationStage
  frontlineScore: number
  scaleScore: number
  finalScore: number | null
  spend: OverviewMetricValue
  impressions: OverviewMetricValue
  messageEntry: OverviewMetricValue
  messageOpen: OverviewMetricValue
  messageLead: OverviewMetricValue
  totalLead: OverviewMetricValue
  newLead: OverviewMetricValue
  validLead: OverviewMetricValue
  duplicateLead: OverviewMetricValue
  invalidLead: OverviewMetricValue
  profileCreate: OverviewMetricValue
  addV: OverviewMetricValue
  firstVisit: OverviewMetricValue
  firstDeal: OverviewMetricValue
  firstRevenue: OverviewMetricValue
  repeatVisit: OverviewMetricValue
  repeatDeal: OverviewMetricValue
  repeatRevenue: OverviewMetricValue
  newRevenue: OverviewMetricValue
  dealUnitPrice: OverviewMetricValue
  roi: OverviewMetricValue
  play5s: OverviewMetricValue
  play50Percent: OverviewMetricValue
  completePlayRate: OverviewMetricValue
  ctr: OverviewMetricValue
  conversionRate: OverviewMetricValue
  entryRate: OverviewMetricValue
  openRate: OverviewMetricValue
  leadRate: OverviewMetricValue
  invalidRate: OverviewMetricValue
  validRate: OverviewMetricValue
  addVRate: OverviewMetricValue
  duplicateRate: OverviewMetricValue
  visitRate: OverviewMetricValue
  dealRate: OverviewMetricValue
  cpm: OverviewMetricValue
  clickCost: OverviewMetricValue
  costPerLead: OverviewMetricValue
  costPerValidLead: OverviewMetricValue
  profileCost: OverviewMetricValue
  costPerAddV: OverviewMetricValue
  costPerVisit: OverviewMetricValue
  costPerDeal: OverviewMetricValue
  threeSecondRate: OverviewMetricValue
  newCustomerVisit: OverviewMetricValue
  newCustomerDeal: OverviewMetricValue
  newCustomerRevenue: OverviewMetricValue
}

export interface OverviewMaterialDetail extends OverviewMaterialRecord {
  manualType: string | null
  copywriterName: string | null
  editorName: string | null
  actualOnlineDays: number
  historicalPlanCount: number
  historicalMaterialIdCount: number
  historicalSummary: OverviewHistoricalSummary
  deliveryMonitoring: OverviewDeliveryMonitoring
  historicalComparison: OverviewHistoricalComparison
  diagnosis: OverviewMaterialDiagnosis
  statusReason: string
  tagReasonSummary: string
  tagReasonDetails: string[]
  resultReasonDetails: string[]
  causeReasonDetails: string[]
  diagnosisSummary: string
  scoreSummary: string
  scoreRuleNotes: string[]
  scoreBreakdown: OverviewScoreBreakdownItem[]
  frontlineScoreBreakdown: OverviewScoreBreakdownItem[]
  scaleScoreBreakdown: OverviewScoreBreakdownItem[]
  scoreHighlights: OverviewScoreBreakdownItem[]
  scoreRisks: OverviewScoreBreakdownItem[]
  offlineWindowEvaluationStage: OverviewEvaluationStage
  offlineWindowFinalScore: number | null
  offlineWindowScoreSummary: string
  offlineWindowScoreRuleNotes: string[]
  offlineWindowScoreBreakdown: OverviewScoreBreakdownItem[]
  offlineWindowDays: number
  comparison: {
    recent3: OverviewMetricSnapshot
    previous3: OverviewMetricSnapshot
  }
  trend: OverviewTrendPoint[]
  materialIdDetails: OverviewMaterialIdDetail[]
}

export interface SummaryCardItem {
  key: string
  label: string
  value: string
  tone: 'blue' | 'green' | 'amber' | 'red'
}

export interface QuickDecisionItem {
  key: OverviewShortcutKey
  label: string
  description: string
  count: number
  active: boolean
}

export type OverviewBaseColumnKey =
  | 'material'
  | 'launchDate'
  | 'offlineDate'
  | 'statusTag'

export type MaterialColumnKey = OverviewBaseColumnKey | OverviewMetricKey

export interface TableColumnConfig {
  key: MaterialColumnKey
  label: string
  minWidth: number
  align?: 'left' | 'right'
}

export interface OverviewSortState {
  field: OverviewSortField
  direction: OverviewSortDirection
}

export interface OverviewApiResponse<T> {
  code: number
  message: string
  data: T | null
}

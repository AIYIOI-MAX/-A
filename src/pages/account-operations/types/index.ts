export interface AccountOperationsOption {
  value: string
  label: string
}

export interface AccountOperationsMetricBundle {
  spend: number
  impressions: number
  clicks: number
  messageEntry: number
  messageOpen: number
  messageLead: number
  newLead: number
  oldLead: number
  invalidLead: number
  validLead: number
  ctr: number
  cpm: number
  conversionRate: number
  costPerMessageLead: number
  costPerValidLead: number
  frequency: number | null
}

export interface AccountOperationsSummary {
  accountCount: number
  activePlanCount: number
  recentNewPlanCount: number
  recentOfflinePlanCount: number
  planNetChange: number
  onlineMaterialCount: number
  newMaterialCount: number
  oldMaterialCount: number
  averageMaterialAgeDays: number | null
  medianMaterialAgeDays: number | null
  averagePlanActiveDays: number | null
  medianPlanActiveDays: number | null
  rangeMetrics: AccountOperationsMetricBundle
  frequency: number | null
}

export interface AccountOperationsAgeBucket {
  bucket: string
  count: number
}

export interface AccountOperationsTrendPoint {
  date: string
  newPlanCount: number
  offlinePlanCount: number
  activePlanCount: number
  onlineMaterialCount: number
  newMaterialCount: number
  oldMaterialCount: number
  metrics: AccountOperationsMetricBundle
  frequency: number | null
}

export interface AccountOperationsAccountRow {
  accountName: string
  activePlanCount: number
  recentNewPlanCount: number
  recentOfflinePlanCount: number
  planNetChange: number
  onlineMaterialCount: number
  newMaterialCount: number
  oldMaterialCount: number
  averageMaterialAgeDays: number | null
  medianMaterialAgeDays: number | null
  averagePlanActiveDays: number | null
  medianPlanActiveDays: number | null
  metrics: AccountOperationsMetricBundle
  frequency: number | null
}

export interface AccountOperationsPlanOverview {
  planIdentifier: string
  accountName: string
  planId: string
  planName: string
  typeName: string
  moduleName: string
  createdAt: string
  latestActiveDate: string
  currentSnapshotDate: string
  isActive: boolean
  activeDays: number
  onlineMaterialCount: number
  newMaterialCount: number
  oldMaterialCount: number
  averageMaterialAgeDays: number | null
  medianMaterialAgeDays: number | null
  rangeMetrics: AccountOperationsMetricBundle
  launchWindow: AccountOperationsMetricBundle
  recentWindow: AccountOperationsMetricBundle
  statusLabel: string
  statusNote: string
  isRecentNewPlan: boolean
  frequency: number | null
}

export interface AccountOperationsRecentEvent {
  date: string
  accountName: string
  eventType: string
  eventLabel: string
  planId: string
  planName: string
  materialRowCount: number
  newMaterialRowCount: number
  oldMaterialRowCount: number
}

export interface AccountOperationsAccountDetail {
  accountName: string
  summary: AccountOperationsSummary
  trend: AccountOperationsTrendPoint[]
  plans: AccountOperationsPlanOverview[]
  recentEvents: AccountOperationsRecentEvent[]
}

export interface AccountOperationsMaterialRow {
  canonicalMaterialName: string
  primaryMaterialName: string
  firstPlanOnlineDate: string
  lastPlanOnlineDate: string
  firstOnlineDate: string
  activeDays: number
  ageDays: number | null
  ageBucket: string
  isCurrentOnline: boolean
  isNewRelativeToPlan: boolean
  metrics: AccountOperationsMetricBundle
  spendShare: number
  messageLeadShare: number
  frequency: number | null
}

export interface AccountOperationsMaterialLaunchImpact {
  canonicalMaterialName: string
  primaryMaterialName: string
  firstPlanOnlineDate: string
  preWindow: AccountOperationsMetricBundle
  postWindow: AccountOperationsMetricBundle
  ctrChangeRate: number
  messageLeadChangeRate: number
  costPerMessageLeadChangeRate: number
  impactLabel: string
  impactNote: string
  frequency: number | null
}

export interface AccountOperationsPlanWindowComparison {
  spendChangeRate: number
  ctrChangeRate: number
  messageLeadChangeRate: number
  costPerMessageLeadChangeRate: number
  frequency: number | null
}

export interface AccountOperationsPlanDetail {
  planIdentifier: string
  accountName: string
  planId: string
  planName: string
  typeName: string
  moduleName: string
  createdAt: string
  latestActiveDate: string
  activeDays: number
  statusLabel: string
  statusNote: string
  currentMetrics: AccountOperationsMetricBundle
  rangeMetrics: AccountOperationsMetricBundle
  launchWindow: AccountOperationsMetricBundle
  recentWindow: AccountOperationsMetricBundle
  windowComparison: AccountOperationsPlanWindowComparison
  materialComposition: {
    onlineMaterialCount: number
    newMaterialCount: number
    oldMaterialCount: number
    averageMaterialAgeDays: number | null
    medianMaterialAgeDays: number | null
    ageDistribution: AccountOperationsAgeBucket[]
  }
  trend: AccountOperationsTrendPoint[]
  materials: AccountOperationsMaterialRow[]
  materialLaunchImpacts: AccountOperationsMaterialLaunchImpact[]
  frequency: number | null
}

export interface AccountOperationsMaterialDetail {
  planIdentifier: string
  canonicalMaterialName: string
  primaryMaterialName: string
  accountName: string
  planId: string
  planName: string
  firstPlanOnlineDate: string
  firstOnlineDate: string
  lastPlanOnlineDate: string
  activeDays: number
  ageDays: number | null
  rangeMetrics: AccountOperationsMetricBundle
  currentMetrics: AccountOperationsMetricBundle
  trend: Array<{
    date: string
    metrics: AccountOperationsMetricBundle
    frequency: number | null
  }>
  planImpact: {
    preWindow: AccountOperationsMetricBundle
    postWindow: AccountOperationsMetricBundle
    ctrChangeRate: number
    messageLeadChangeRate: number
    costPerMessageLeadChangeRate: number
    frequency: number | null
  }
  frequency: number | null
}

export interface AccountOperationsFilterOptions {
  typeOptions: AccountOperationsOption[]
  moduleOptions: AccountOperationsOption[]
  accountOptions: AccountOperationsOption[]
}

export interface AccountOperationsMeta {
  startDate: string
  endDate: string
  selectedType: string
  selectedModule: string
  selectedAccount: string
  focusAccount: string
  focusPlanIdentifier: string
  focusMaterialName: string
  frequencyUnavailableReason: string
}

export interface AccountOperationsMethodology {
  title: string
  notes: string[]
}

export interface AccountOperationsFocusPayload {
  account: AccountOperationsAccountDetail | null
  plan: AccountOperationsPlanDetail | null
  material: AccountOperationsMaterialDetail | null
}

export interface AccountOperationsPayload {
  dashboard: {
    summary: AccountOperationsSummary
    planSurvivalDistribution: AccountOperationsAgeBucket[]
    trend: AccountOperationsTrendPoint[]
    accounts: AccountOperationsAccountRow[]
    recentNewPlans: AccountOperationsPlanOverview[]
  }
  focus: AccountOperationsFocusPayload
  filterOptions: AccountOperationsFilterOptions
  meta: AccountOperationsMeta
  methodology: AccountOperationsMethodology
}

export interface AccountOperationsFilters {
  startDate: string
  endDate: string
  selectedType: string
  selectedModule: string
  selectedAccount: string
}

export interface AccountOperationsFocusState {
  level: 'account' | 'plan' | 'material' | null
  accountName: string | null
  planIdentifier: string | null
  materialName: string | null
}

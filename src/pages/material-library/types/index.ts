export type MaterialLibraryMetricType = 'count' | 'currency' | 'percent' | 'ratio'

export type MaterialLibraryMetricKey =
  | 'spend'
  | 'impressions'
  | 'messageEntry'
  | 'messageOpen'
  | 'messageLead'
  | 'validLead'
  | 'invalidLead'
  | 'duplicateLead'
  | 'profileCreate'
  | 'totalVisit'
  | 'totalDeal'
  | 'totalRevenue'
  | 'threeSecondRate'
  | 'completePlayRate'
  | 'ctr'
  | 'conversionRate'
  | 'openRate'
  | 'leadRate'
  | 'validRate'
  | 'costPerEntry'
  | 'costPerOpen'
  | 'costPerLead'
  | 'profileCost'
  | 'costPerDeal'
  | 'roi'

export interface MaterialLibraryOption {
  value: string
  label: string
}

export interface MaterialLibraryMetricOption {
  key: MaterialLibraryMetricKey
  label: string
  group: string
  type: MaterialLibraryMetricType
  availability?: 'available' | 'unavailable'
  availabilityNote?: string
}

export type MaterialLibraryMetricSnapshot = Record<MaterialLibraryMetricKey, number | null>

export interface MaterialLibraryMonthMetrics {
  month: string
  metrics: MaterialLibraryMetricSnapshot
}

export interface MaterialLibraryWindow {
  availableStartMonth: string | null
  availableEndMonth: string | null
  startMonth: string
  endMonth: string
  months: string[]
}

export interface MaterialLibraryFilterOptions {
  categoryOptions: MaterialLibraryOption[]
  moduleOptions: MaterialLibraryOption[]
  typeOptions: MaterialLibraryOption[]
  contentOptions: MaterialLibraryOption[]
  editorOptions: MaterialLibraryOption[]
}

export interface MaterialLibraryVideoNode {
  nodeType: 'video'
  key: string
  canonicalMaterialName: string
  primaryMaterialName: string
  moduleName: string
  rawTypeName: string
  firstOnlineDate: string | null
  lastOnlineDate: string | null
  actualOnlineDays: number
  historicalPlanCount: number
  materialIdCount: number
  editorName: string
  copywriterName: string
  manualType: string
  remark: string
  updatedAt: string | null
  isUnclassified: boolean
  summary: MaterialLibraryMetricSnapshot
  monthlyMetrics: MaterialLibraryMonthMetrics[]
}

export interface MaterialLibraryTypeNode {
  nodeType: 'type'
  key: string
  typeName: string
  isUnclassified: boolean
  videoCount: number
  summary: MaterialLibraryMetricSnapshot
  monthlyMetrics: MaterialLibraryMonthMetrics[]
  videos: MaterialLibraryVideoNode[]
}

export interface MaterialLibraryTypeDrawerTarget {
  moduleName: string
  typeNode: MaterialLibraryTypeNode
}

export interface MaterialLibraryModuleNode {
  nodeType: 'module'
  key: string
  moduleName: string
  typeCount: number
  videoCount: number
  unclassifiedVideoCount: number
  summary: MaterialLibraryMetricSnapshot
  monthlyMetrics: MaterialLibraryMonthMetrics[]
  types: MaterialLibraryTypeNode[]
}

export interface MaterialLibraryOverviewSummary {
  moduleCount: number
  typeCount: number
  videoCount: number
  unclassifiedVideoCount: number
  summary: MaterialLibraryMetricSnapshot
  monthlyMetrics: MaterialLibraryMonthMetrics[]
}

export interface MaterialLibraryResponse {
  window: MaterialLibraryWindow
  filterOptions: MaterialLibraryFilterOptions
  overview: MaterialLibraryOverviewSummary
  modules: MaterialLibraryModuleNode[]
}

export interface MaterialLibraryFilters {
  startMonth: string
  endMonth: string
  publishMonth: string[]
  selectedCategory: string
  selectedModule: string
  selectedType: string
  selectedContent: string
  selectedEditor: string
}

export interface MaterialClassificationPayload {
  canonicalMaterialName: string
  primaryMaterialName: string
  editorName: string
  copywriterName: string
  manualType: string
}

export type MaterialLibraryEditableField =
  | 'editorName'
  | 'copywriterName'
  | 'manualType'

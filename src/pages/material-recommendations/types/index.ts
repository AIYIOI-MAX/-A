export interface MaterialRecommendationSummary {
  stopSuggestionCount: number
  retrySuggestionCount: number
  highPrioritySuggestionCount: number
}

export interface MaterialRecommendationItem {
  canonicalMaterialName: string
  primaryMaterialName: string
  typeName: string
  moduleName: string
  firstOnlineDate?: string | null
  lastOnlineDate?: string | null
  currentRoundStartDate?: string | null
  historicalPlanCount?: number | null
  status: string
  tag: string
  finalScore: number | null
  decisionAction: string
  decisionConclusion: string
  spend: number | null
  messageOpen?: number | null
  messageLead: number | null
  invalidLead?: number | null
  validLead: number | null
  profileCreate?: number | null
  firstVisit: number | null
  firstDeal?: number | null
  firstUnitPrice?: number | null
  newRevenue?: number | null
  roi: number | null
  isHighPriority: boolean
  suggestionReason: string
}

export interface MaterialRecommendationsResponse {
  summary: MaterialRecommendationSummary
  stopSuggestions: MaterialRecommendationItem[]
  retrySuggestions: MaterialRecommendationItem[]
}

export interface MaterialRecommendationsFilters {
  startDate: string
  endDate: string
  judgmentDate: string
  selectedType: string
  selectedModule: string
}

export interface MaterialRecommendationsFilterOptions {
  typeOptions: { value: string; label: string }[]
  moduleOptions: { value: string; label: string }[]
}

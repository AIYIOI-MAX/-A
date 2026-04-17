export interface AccountOperationsSummary {
  latestDate: string
  latestNewPlanCount: number
  latestOfflinePlanCount: number
  rangePlanEventCount: number
  rangeNewMaterialRowCount: number
  rangeOldMaterialRowCount: number
}

export interface AccountOperationsTrendPoint {
  date: string
  newPlanCount: number
  offlinePlanCount: number
  newMaterialRowCount: number
  oldMaterialRowCount: number
}

export interface AccountOperationsDailyAccountItem {
  date: string
  accountName: string
  newPlanCount: number
  offlinePlanCount: number
  planEventCount: number
  materialRowCount: number
  newMaterialRowCount: number
  oldMaterialRowCount: number
}

export interface AccountOperationsPlanDetailItem {
  date: string
  referenceStatDay: string
  accountName: string
  typeName: string
  moduleName: string
  eventType: string
  eventLabel: string
  planId: string
  planName: string
  materialRowCount: number
  newMaterialRowCount: number
  oldMaterialRowCount: number
}

export interface AccountOperationsPayload {
  summary: AccountOperationsSummary
  trend: AccountOperationsTrendPoint[]
  dailyAccounts: AccountOperationsDailyAccountItem[]
  planDetails: AccountOperationsPlanDetailItem[]
  filterOptions: {
    accountOptions: Array<{ value: string; label: string }>
  }
  methodology: {
    title: string
    description: string
  }
}

export interface AccountOperationsFilters {
  startDate: string
  endDate: string
  selectedAccount: string
}

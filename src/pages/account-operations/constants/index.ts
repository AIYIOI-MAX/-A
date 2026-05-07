import type { AccountOperationsFilters, AccountOperationsFocusState } from '../types'

function pad(value: number) {
  return `${value}`.padStart(2, '0')
}

function formatDate(target: Date) {
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}`
}

export const ACCOUNT_OPERATIONS_ALL_VALUE = 'all'

export const ACCOUNT_OPERATIONS_RANGE_PRESETS = [
  { label: '最近 7 天', days: 7 },
  { label: '最近 14 天', days: 14 },
  { label: '最近 30 天', days: 30 },
] as const

export function buildRelativeAccountOperationsRange(days: number) {
  const today = new Date()
  const start = new Date(today)
  start.setDate(start.getDate() - Math.max(days - 1, 0))

  return {
    startDate: formatDate(start),
    endDate: formatDate(today),
  }
}

export function buildDefaultAccountOperationsFilters(): AccountOperationsFilters {
  return {
    ...buildRelativeAccountOperationsRange(30),
    selectedType: ACCOUNT_OPERATIONS_ALL_VALUE,
    selectedModule: ACCOUNT_OPERATIONS_ALL_VALUE,
    selectedAccount: ACCOUNT_OPERATIONS_ALL_VALUE,
  }
}

export function buildEmptyAccountOperationsFocus(): AccountOperationsFocusState {
  return {
    level: null,
    accountName: null,
    planIdentifier: null,
    materialName: null,
  }
}

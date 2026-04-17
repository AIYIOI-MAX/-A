import type { AccountOperationsFilters } from '../types'

function pad(value: number) {
  return `${value}`.padStart(2, '0')
}

function formatDate(target: Date) {
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}`
}

export function buildDefaultAccountOperationsFilters(): AccountOperationsFilters {
  const today = new Date()
  const start = new Date(today)
  start.setDate(start.getDate() - 29)

  return {
    startDate: formatDate(start),
    endDate: formatDate(today),
    selectedAccount: 'all',
  }
}

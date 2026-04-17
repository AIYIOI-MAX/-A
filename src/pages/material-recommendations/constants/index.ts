import type { MaterialRecommendationsFilters } from '../types'

function pad(value: number) {
  return `${value}`.padStart(2, '0')
}

function formatDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function buildDefaultRecommendationFilters(): MaterialRecommendationsFilters {
  const today = new Date()
  const start = new Date(today)
  start.setDate(start.getDate() - 29)

  return {
    startDate: formatDate(start),
    endDate: formatDate(today),
    judgmentDate: formatDate(today),
    selectedType: 'all',
    selectedModule: 'all',
  }
}

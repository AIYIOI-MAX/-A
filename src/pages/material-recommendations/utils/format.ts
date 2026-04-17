import type { MaterialRecommendationItem, MaterialRecommendationsFilters } from '../types'

export function formatRecommendationNumber(value: number | null | undefined, digits = 0) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  return new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export function buildOverviewQueryString(
  item: MaterialRecommendationItem,
  filters: MaterialRecommendationsFilters,
) {
  const params = new URLSearchParams({
    material: item.canonicalMaterialName,
    startDate: filters.startDate,
    endDate: filters.endDate,
    judgmentDate: filters.judgmentDate,
    selectedType: filters.selectedType,
    selectedModule: filters.selectedModule,
  })
  return `/overview?${params.toString()}`
}

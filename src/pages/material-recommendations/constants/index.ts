import type { MaterialRecommendationsFilters } from '../types'

export const FIXED_RECOMMENDATION_JUDGMENT_DATE = '2026-04-14'
export const RECOMMENDATION_HISTORY_START_DATE = '2000-01-01'

function resolveRecommendationJudgmentDate(value: string | undefined) {
  const normalizedValue = value?.trim()
  return normalizedValue || FIXED_RECOMMENDATION_JUDGMENT_DATE
}

function padDatePart(value: number) {
  return `${value}`.padStart(2, '0')
}

export function getRecommendationTodayDate() {
  const today = new Date()
  return `${today.getFullYear()}-${padDatePart(today.getMonth() + 1)}-${padDatePart(today.getDate())}`
}

export function buildDefaultRecommendationFilters(): MaterialRecommendationsFilters {
  const judgmentDate = resolveRecommendationJudgmentDate(FIXED_RECOMMENDATION_JUDGMENT_DATE)

  return normalizeRecommendationFilters({
    startDate: RECOMMENDATION_HISTORY_START_DATE,
    endDate: judgmentDate,
    judgmentDate,
    selectedType: 'all',
    selectedModule: 'all',
  })
}

export function normalizeRecommendationFilters(
  filters: MaterialRecommendationsFilters,
): MaterialRecommendationsFilters {
  const judgmentDate = resolveRecommendationJudgmentDate(filters.judgmentDate)

  return {
    ...filters,
    startDate: RECOMMENDATION_HISTORY_START_DATE,
    endDate: judgmentDate,
    judgmentDate,
  }
}

export function getRecommendationHistoryLabel(judgmentDate: string) {
  return `全量历史截至 ${resolveRecommendationJudgmentDate(judgmentDate)}`
}

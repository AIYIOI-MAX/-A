import type {
  MaterialRecommendationsFilters,
  MaterialRecommendationsResponse,
} from '../types'
import { buildApiUrl } from '../../../shared/api/runtime'

interface ApiEnvelope<T> {
  code: number
  message: string
  data: T
}

function buildUrl(path: string, params: Record<string, string | undefined>) {
  return buildApiUrl(path, params)
}

export async function fetchMaterialRecommendations(
  filters: MaterialRecommendationsFilters,
) {
  const response = await fetch(
    buildUrl('/api/material-recommendations', {
      startDate: filters.startDate,
      endDate: filters.endDate,
      judgmentDate: filters.judgmentDate,
      selectedType: filters.selectedType,
      selectedModule: filters.selectedModule,
    }),
  )
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<MaterialRecommendationsResponse> | null

  if (!response.ok || !payload || payload.code !== 0) {
    throw new Error(payload?.message || `request failed: ${response.status}`)
  }

  return payload.data
}

export async function fetchMaterialRecommendationsFilterOptions(
  filters: Pick<MaterialRecommendationsFilters, 'startDate' | 'endDate'>,
) {
  const response = await fetch(
    buildUrl('/api/dashboard/meta', {
      startDate: filters.startDate,
      endDate: filters.endDate,
    }),
  )
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<{
    typeOptions: Array<{ value: string; label: string; modules: Array<{ value: string; label: string }> }>
  }> | null

  if (!response.ok || !payload || payload.code !== 0) {
    throw new Error(payload?.message || `request failed: ${response.status}`)
  }

  const typeOptions = payload.data.typeOptions.map((item) => ({
    value: item.value,
    label: item.label,
  }))
  const moduleMap = new Map<string, { value: string; label: string }>()
  payload.data.typeOptions.forEach((item) => {
    item.modules.forEach((moduleItem) => {
      moduleMap.set(moduleItem.value, {
        value: moduleItem.value,
        label: moduleItem.label,
      })
    })
  })

  return {
    typeOptions,
    moduleOptions: Array.from(moduleMap.values()),
  }
}

import type {
  MaterialClassificationPayload,
  MaterialLibraryFilters,
  MaterialLibraryResponse,
} from '../types'

const MATERIAL_LIBRARY_API_BASE_URL =
  import.meta.env.VITE_OVERVIEW_API_BASE_URL
  ?? import.meta.env.VITE_DASHBOARD_API_BASE_URL
  ?? 'http://127.0.0.1:8000'

interface ApiEnvelope<T> {
  code: number
  message: string
  data: T
}

function buildUrl(path: string, params?: Record<string, string | undefined>) {
  const url = new URL(path, MATERIAL_LIBRARY_API_BASE_URL)
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value) {
      url.searchParams.set(key, value)
    }
  })
  return url.toString()
}

async function requestApi<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null

  if (!response.ok || !payload || payload.code !== 0) {
    throw new Error(payload?.message || `request failed: ${response.status}`)
  }

  return payload.data
}

export function fetchMaterialLibraryMaterials(filters: MaterialLibraryFilters) {
  return requestApi<MaterialLibraryResponse>(
    buildUrl('/api/material-library/materials', {
      keyword: filters.keyword.trim() || undefined,
      selectedType: filters.selectedType,
      selectedModule: filters.selectedModule,
      maintenanceStatus: filters.maintenanceStatus,
      page: String(filters.page),
      pageSize: String(filters.pageSize),
    }),
  )
}

export function upsertMaterialLibraryClassification(payload: MaterialClassificationPayload) {
  return requestApi<{ saved: boolean }>(
    buildUrl('/api/material-library/classification/upsert'),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  )
}

export function batchUpsertMaterialLibraryClassification(items: MaterialClassificationPayload[]) {
  return requestApi<{ count: number }>(
    buildUrl('/api/material-library/classification/batch-upsert'),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    },
  )
}

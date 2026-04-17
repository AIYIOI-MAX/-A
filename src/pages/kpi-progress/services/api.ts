import type {
  KpiProgressPayload,
  KpiTargetDraft,
  KpiTargetsPayload,
} from '../types'

const API_BASE_URL =
  import.meta.env.VITE_OVERVIEW_API_BASE_URL
  ?? import.meta.env.VITE_DASHBOARD_API_BASE_URL
  ?? 'http://127.0.0.1:8000'

interface ApiEnvelope<T> {
  code: number
  message: string
  data: T
}

function buildUrl(path: string, params?: Record<string, string | undefined>) {
  const url = new URL(path, API_BASE_URL)
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value) {
      url.searchParams.set(key, value)
    }
  })
  return url.toString()
}

async function requestApi<T>(url: string, init?: RequestInit) {
  const response = await fetch(url, init)
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null
  if (!response.ok || !payload || payload.code !== 0) {
    throw new Error(payload?.message || `request failed: ${response.status}`)
  }
  return payload.data
}

export function fetchKpiTargets(targetMonth: string) {
  return requestApi<KpiTargetsPayload>(
    buildUrl('/api/kpi/targets', {
      targetMonth,
    }),
  )
}

export function fetchKpiProgress(
  targetMonth: string,
  selectedType: string,
  selectedModule: string,
) {
  return requestApi<KpiProgressPayload>(
    buildUrl('/api/kpi/progress', {
      targetMonth,
      selectedType,
      selectedModule,
    }),
  )
}

export function upsertKpiTarget(targetMonth: string, draft: KpiTargetDraft) {
  return requestApi<{ saved: boolean }>(buildUrl('/api/kpi/targets/upsert'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      targetMonth,
      ...draft,
      targetValue: Number(draft.targetValue),
    }),
  })
}

export function deleteKpiTarget(id: number) {
  return requestApi<{ deleted: boolean }>(buildUrl(`/api/kpi/targets/${id}`), {
    method: 'DELETE',
  })
}

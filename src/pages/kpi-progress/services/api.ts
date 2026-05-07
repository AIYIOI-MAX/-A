import type {
  KpiProgressPayload,
  KpiTargetDraft,
  KpiTargetsPayload,
} from '../types'
import { applyApiRequestDefaults, buildApiUrl } from '../../../shared/api/runtime'

interface ApiEnvelope<T> {
  code: number
  message: string
  data: T
}

function buildUrl(path: string, params?: Record<string, string | undefined>) {
  return buildApiUrl(path, params)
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
  return requestApi<{ saved: boolean }>(
    buildUrl('/api/kpi/targets/upsert'),
    applyApiRequestDefaults(
      {
        method: 'POST',
        body: JSON.stringify({
          targetMonth,
          ...draft,
          targetValue: Number(draft.targetValue),
        }),
      },
      { admin: true, json: true },
    ),
  )
}

export function deleteKpiTarget(id: number) {
  return requestApi<{ deleted: boolean }>(
    buildUrl(`/api/kpi/targets/${id}`),
    applyApiRequestDefaults(
      {
        method: 'DELETE',
      },
      { admin: true },
    ),
  )
}

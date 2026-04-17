import type {
  AccountOperationsFilters,
  AccountOperationsPayload,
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

function buildUrl(path: string, params: Record<string, string | undefined>) {
  const url = new URL(path, API_BASE_URL)
  Object.entries(params).forEach(([key, value]) => {
    if (value) {
      url.searchParams.set(key, value)
    }
  })
  return url.toString()
}

export async function fetchAccountOperations(filters: AccountOperationsFilters) {
  const response = await fetch(
    buildUrl('/api/account-operations', {
      startDate: filters.startDate,
      endDate: filters.endDate,
      selectedAccount: filters.selectedAccount,
    }),
  )
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<AccountOperationsPayload> | null

  if (!response.ok || !payload || payload.code !== 0) {
    throw new Error(payload?.message || `request failed: ${response.status}`)
  }

  return payload.data
}

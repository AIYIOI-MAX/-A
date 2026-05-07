import type {
  AccountOperationsFilters,
  AccountOperationsFocusPayload,
  AccountOperationsFocusState,
  AccountOperationsPayload,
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

async function requestAccountOperations(params: Record<string, string | undefined>) {
  const response = await fetch(buildUrl('/api/account-operations', params))
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<AccountOperationsPayload> | null

  if (!response.ok || !payload || payload.code !== 0) {
    throw new Error(payload?.message || `request failed: ${response.status}`)
  }

  return payload.data
}

export function fetchAccountOperationsOverview(filters: AccountOperationsFilters) {
  return requestAccountOperations({
    startDate: filters.startDate,
    endDate: filters.endDate,
    selectedType: filters.selectedType,
    selectedModule: filters.selectedModule,
    selectedAccount: filters.selectedAccount,
  })
}

export async function fetchAccountOperationsFocus(
  filters: AccountOperationsFilters,
  focus: AccountOperationsFocusState,
) {
  const payload = await requestAccountOperations({
    startDate: filters.startDate,
    endDate: filters.endDate,
    selectedType: filters.selectedType,
    selectedModule: filters.selectedModule,
    selectedAccount: filters.selectedAccount,
    focusAccount: focus.accountName ?? undefined,
    focusPlanIdentifier: focus.planIdentifier ?? undefined,
    focusMaterialName: focus.materialName ?? undefined,
  })

  return payload.focus as AccountOperationsFocusPayload
}

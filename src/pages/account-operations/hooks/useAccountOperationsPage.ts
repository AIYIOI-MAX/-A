import { useEffect, useState } from 'react'
import { buildDefaultAccountOperationsFilters } from '../constants'
import { fetchAccountOperations } from '../services/api'
import type { AccountOperationsFilters, AccountOperationsPayload } from '../types'

const EMPTY_PAYLOAD: AccountOperationsPayload = {
  summary: {
    latestDate: '',
    latestNewPlanCount: 0,
    latestOfflinePlanCount: 0,
    rangePlanEventCount: 0,
    rangeNewMaterialRowCount: 0,
    rangeOldMaterialRowCount: 0,
  },
  trend: [],
  dailyAccounts: [],
  planDetails: [],
  filterOptions: {
    accountOptions: [{ value: 'all', label: '全部账户' }],
  },
  methodology: {
    title: '口径说明',
    description: '',
  },
}

export function useAccountOperationsPage() {
  const [filters, setFilters] = useState<AccountOperationsFilters>(
    buildDefaultAccountOperationsFilters(),
  )
  const [payload, setPayload] = useState<AccountOperationsPayload>(EMPTY_PAYLOAD)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadSeed, setReloadSeed] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setErrorMessage(null)

    async function load() {
      try {
        const result = await fetchAccountOperations(filters)
        if (!active) {
          return
        }
        setPayload(result)
      } catch (error) {
        if (!active) {
          return
        }
        setErrorMessage(error instanceof Error ? error.message : '账户操作监控加载失败。')
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void load()
    return () => {
      active = false
    }
  }, [filters, reloadSeed])

  function updateFilter<Key extends keyof AccountOperationsFilters>(
    key: Key,
    value: AccountOperationsFilters[Key],
  ) {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  return {
    filters,
    payload,
    loading,
    errorMessage,
    updateFilter,
    updateDateRange: (value: { startDate: string; endDate: string }) =>
      setFilters((current) => ({ ...current, ...value })),
    reload: () => setReloadSeed((current) => current + 1),
  }
}

import { useEffect, useState } from 'react'
import {
  ACCOUNT_OPERATIONS_ALL_VALUE,
  buildDefaultAccountOperationsFilters,
  buildEmptyAccountOperationsFocus,
  buildRelativeAccountOperationsRange,
} from '../constants'
import {
  fetchAccountOperationsFocus,
  fetchAccountOperationsOverview,
} from '../services/api'
import type {
  AccountOperationsFilterOptions,
  AccountOperationsFilters,
  AccountOperationsFocusPayload,
  AccountOperationsFocusState,
  AccountOperationsMethodology,
  AccountOperationsMeta,
  AccountOperationsPayload,
} from '../types'

const EMPTY_METRICS = {
  spend: 0,
  impressions: 0,
  clicks: 0,
  messageEntry: 0,
  messageOpen: 0,
  messageLead: 0,
  newLead: 0,
  oldLead: 0,
  invalidLead: 0,
  validLead: 0,
  ctr: 0,
  cpm: 0,
  conversionRate: 0,
  costPerMessageLead: 0,
  costPerValidLead: 0,
  frequency: null,
}

function buildEmptyMeta(filters: AccountOperationsFilters): AccountOperationsMeta {
  return {
    startDate: filters.startDate,
    endDate: filters.endDate,
    selectedType: filters.selectedType,
    selectedModule: filters.selectedModule,
    selectedAccount: filters.selectedAccount,
    focusAccount: ACCOUNT_OPERATIONS_ALL_VALUE,
    focusPlanIdentifier: '',
    focusMaterialName: '',
    frequencyUnavailableReason: '',
  }
}

function buildEmptyFilterOptions(): AccountOperationsFilterOptions {
  return {
    typeOptions: [{ value: ACCOUNT_OPERATIONS_ALL_VALUE, label: '全部类型' }],
    moduleOptions: [{ value: ACCOUNT_OPERATIONS_ALL_VALUE, label: '全部模块' }],
    accountOptions: [{ value: ACCOUNT_OPERATIONS_ALL_VALUE, label: '全部账户' }],
  }
}

function buildEmptyMethodology(): AccountOperationsMethodology {
  return {
    title: '指标口径',
    notes: [],
  }
}

function buildEmptyFocusPayload(): AccountOperationsFocusPayload {
  return {
    account: null,
    plan: null,
    material: null,
  }
}

function buildEmptyPayload(filters: AccountOperationsFilters): AccountOperationsPayload {
  return {
    dashboard: {
      summary: {
        accountCount: 0,
        activePlanCount: 0,
        recentNewPlanCount: 0,
        recentOfflinePlanCount: 0,
        planNetChange: 0,
        onlineMaterialCount: 0,
        newMaterialCount: 0,
        oldMaterialCount: 0,
        averageMaterialAgeDays: null,
        medianMaterialAgeDays: null,
        averagePlanActiveDays: null,
        medianPlanActiveDays: null,
        rangeMetrics: EMPTY_METRICS,
        frequency: null,
      },
      planSurvivalDistribution: [],
      trend: [],
      accounts: [],
      recentNewPlans: [],
    },
    focus: buildEmptyFocusPayload(),
    filterOptions: buildEmptyFilterOptions(),
    meta: buildEmptyMeta(filters),
    methodology: buildEmptyMethodology(),
  }
}

function buildNextFilters<Key extends keyof AccountOperationsFilters>(
  current: AccountOperationsFilters,
  key: Key,
  value: AccountOperationsFilters[Key],
) {
  const next: AccountOperationsFilters = {
    ...current,
    [key]: value,
  }

  if (key === 'selectedType') {
    next.selectedModule = ACCOUNT_OPERATIONS_ALL_VALUE
    next.selectedAccount = ACCOUNT_OPERATIONS_ALL_VALUE
  }

  if (key === 'selectedModule') {
    next.selectedAccount = ACCOUNT_OPERATIONS_ALL_VALUE
  }

  return next
}

export function useAccountOperationsPage() {
  const [filters, setFilters] = useState<AccountOperationsFilters>(
    buildDefaultAccountOperationsFilters(),
  )
  const [focus, setFocus] = useState<AccountOperationsFocusState>(buildEmptyAccountOperationsFocus())
  const [overviewPayload, setOverviewPayload] = useState<AccountOperationsPayload>(
    buildEmptyPayload(buildDefaultAccountOperationsFilters()),
  )
  const [focusPayload, setFocusPayload] = useState<AccountOperationsFocusPayload>(
    buildEmptyFocusPayload(),
  )
  const [overviewLoading, setOverviewLoading] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [overviewErrorMessage, setOverviewErrorMessage] = useState<string | null>(null)
  const [detailErrorMessage, setDetailErrorMessage] = useState<string | null>(null)
  const [reloadSeed, setReloadSeed] = useState(0)

  useEffect(() => {
    let active = true
    setOverviewLoading(true)
    setOverviewErrorMessage(null)

    async function loadOverview() {
      try {
        const result = await fetchAccountOperationsOverview(filters)
        if (!active) {
          return
        }
        setOverviewPayload(result)
      } catch (error) {
        if (!active) {
          return
        }
        setOverviewErrorMessage(
          error instanceof Error ? error.message : '账户操作页数据加载失败。',
        )
      } finally {
        if (active) {
          setOverviewLoading(false)
        }
      }
    }

    void loadOverview()
    return () => {
      active = false
    }
  }, [filters, reloadSeed])

  useEffect(() => {
    let active = true

    if (!focus.level) {
      setDetailLoading(false)
      setDetailErrorMessage(null)
      setFocusPayload(buildEmptyFocusPayload())
      return () => {
        active = false
      }
    }

    setDetailLoading(true)
    setDetailErrorMessage(null)
    setFocusPayload(buildEmptyFocusPayload())

    async function loadFocus() {
      try {
        const result = await fetchAccountOperationsFocus(filters, focus)
        if (!active) {
          return
        }
        setFocusPayload(result)
      } catch (error) {
        if (!active) {
          return
        }
        setDetailErrorMessage(
          error instanceof Error ? error.message : '详情数据加载失败。',
        )
      } finally {
        if (active) {
          setDetailLoading(false)
        }
      }
    }

    void loadFocus()
    return () => {
      active = false
    }
  }, [filters, focus, reloadSeed])

  function updateDateRange(value: { startDate: string; endDate: string }) {
    setFilters((current) => ({
      ...current,
      startDate: value.startDate,
      endDate: value.endDate,
    }))
    setFocus(buildEmptyAccountOperationsFocus())
  }

  function applyQuickRange(days: number) {
    setFilters((current) => ({
      ...current,
      ...buildRelativeAccountOperationsRange(days),
    }))
    setFocus(buildEmptyAccountOperationsFocus())
  }

  function updateFilter<Key extends keyof AccountOperationsFilters>(
    key: Key,
    value: AccountOperationsFilters[Key],
  ) {
    setFilters((current) => buildNextFilters(current, key, value))
    setFocus(buildEmptyAccountOperationsFocus())
  }

  function resetFilters() {
    setFilters(buildDefaultAccountOperationsFilters())
    setFocus(buildEmptyAccountOperationsFocus())
  }

  function openAccount(accountName: string) {
    setFocus({
      level: 'account',
      accountName,
      planIdentifier: null,
      materialName: null,
    })
  }

  function openPlan(planIdentifier: string, accountName: string) {
    setFocus({
      level: 'plan',
      accountName,
      planIdentifier,
      materialName: null,
    })
  }

  function openMaterial(materialName: string) {
    setFocus((current) => ({
      level: 'material',
      accountName: current.accountName,
      planIdentifier: current.planIdentifier,
      materialName,
    }))
  }

  function closeDrawer() {
    setFocus(buildEmptyAccountOperationsFocus())
  }

  function goBack() {
    setFocus((current) => {
      if (current.level === 'material') {
        return {
          level: 'plan',
          accountName: current.accountName,
          planIdentifier: current.planIdentifier,
          materialName: null,
        }
      }

      if (current.level === 'plan') {
        return {
          level: 'account',
          accountName: current.accountName,
          planIdentifier: null,
          materialName: null,
        }
      }

      return buildEmptyAccountOperationsFocus()
    })
  }

  return {
    filters,
    focus,
    overviewPayload,
    focusPayload,
    overviewLoading,
    detailLoading,
    overviewErrorMessage,
    detailErrorMessage,
    updateDateRange,
    applyQuickRange,
    updateFilter,
    resetFilters,
    openAccount,
    openPlan,
    openMaterial,
    closeDrawer,
    goBack,
    reload: () => setReloadSeed((current) => current + 1),
  }
}

import { useEffect, useState } from 'react'
import { fetchDashboardMeta } from '../../dashboard/services/api'
import type { DashboardModuleOption, DashboardTypeOption } from '../../dashboard/types'
import { buildDefaultKpiFilters, DEFAULT_KPI_TARGET_DRAFT } from '../constants'
import {
  deleteKpiTarget,
  fetchKpiProgress,
  fetchKpiTargets,
  upsertKpiTarget,
} from '../services/api'
import type {
  KpiFilterOption,
  KpiMetricOption,
  KpiProgressFilters,
  KpiProgressItem,
  KpiProgressPayload,
  KpiTargetDraft,
  KpiTargetsPayload,
} from '../types'

type KpiProgressScope = {
  selectedType: string
  selectedModule: string
}

type KpiModalScopeKind = 'type' | 'module'

const ALL_FILTER_VALUE = 'all'
const PREFERRED_TYPE_ORDER = ['all', '医生号', '本地推']

export function buildScopeKey(scope: KpiProgressScope) {
  return `${scope.selectedType}::${scope.selectedModule}`
}

export function buildMonthDateRange(targetMonth: string) {
  const [yearText, monthText] = targetMonth.split('-')
  const year = Number(yearText)
  const month = Number(monthText)
  const monthStart = new Date(year, month - 1, 1)
  const monthEnd = new Date(year, month, 0)
  const today = new Date()
  const endDate = (
    today.getFullYear() === year
    && today.getMonth() + 1 === month
    && today < monthEnd
  )
    ? today
    : monthEnd

  return {
    startDate: monthStart.toISOString().slice(0, 10),
    endDate: endDate.toISOString().slice(0, 10),
  }
}

function buildEmptyMetricItem(
  payload: Pick<KpiProgressPayload, 'targetMonth' | 'selectedType' | 'selectedModule'>,
  metricOption: KpiMetricOption,
): KpiProgressItem {
  return {
    id: 0,
    targetMonth: payload.targetMonth,
    selectedType: payload.selectedType,
    selectedModule: payload.selectedModule,
    metricKey: metricOption.value,
    metricLabel: metricOption.label,
    targetValue: null,
    goalDirection: metricOption.goalDirection,
    remark: '',
    enabled: false,
    createdAt: null,
    updatedAt: null,
    actualValue: null,
    completionRate: null,
    achievementStatus: '未配置',
  }
}

export function ensureFixedMetricItems(
  payload: KpiProgressPayload,
  fallbackMetricOptions: KpiMetricOption[],
): KpiProgressPayload {
  const metricOptions = payload.metricOptions.length > 0
    ? payload.metricOptions
    : fallbackMetricOptions

  if (metricOptions.length === 0) {
    return payload
  }

  const itemsByMetricKey = new Map(
    payload.items.map((item) => [item.metricKey, item] as const),
  )
  const knownMetricKeys = new Set(metricOptions.map((option) => option.value))
  const orderedItems = metricOptions.map(
    (metricOption) =>
      itemsByMetricKey.get(metricOption.value)
      ?? buildEmptyMetricItem(payload, metricOption),
  )
  const extraItems = payload.items.filter((item) => !knownMetricKeys.has(item.metricKey))

  return {
    ...payload,
    metricOptions,
    items: [...orderedItems, ...extraItems],
  }
}

function buildEmptyProgressPayload(filters: KpiProgressFilters): KpiProgressPayload {
  return {
    targetMonth: filters.targetMonth,
    selectedType: filters.selectedType,
    selectedModule: filters.selectedModule,
    summary: {
      targetCount: 0,
      achievedCount: 0,
      pendingCount: 0,
      averageCompletionRate: null,
    },
    items: [],
    filterOptions: {
      typeOptions: [{ value: ALL_FILTER_VALUE, label: '全部' }],
      moduleOptions: [{ value: ALL_FILTER_VALUE, label: '全部' }],
    },
    metricOptions: [],
    actualDateRange: {
      startDate: '',
      endDate: '',
    },
  }
}

function buildTypeFilterOptions(typeOptions: DashboardTypeOption[]): KpiFilterOption[] {
  if (typeOptions.length === 0) {
    return [{ value: ALL_FILTER_VALUE, label: '全部' }]
  }

  return typeOptions.map((option) => ({
    value: option.value,
    label: option.label,
  }))
}

function normalizeModuleOptions(modules: DashboardModuleOption[]): KpiFilterOption[] {
  if (modules.length === 0) {
    return [{ value: ALL_FILTER_VALUE, label: '全部' }]
  }

  if (modules.some((option) => option.value === ALL_FILTER_VALUE)) {
    return modules.map((option) => ({
      value: option.value,
      label: option.label,
    }))
  }

  return [
    { value: ALL_FILTER_VALUE, label: '全部' },
    ...modules.map((option) => ({
      value: option.value,
      label: option.label,
    })),
  ]
}

function buildModuleFilterOptions(
  selectedType: string,
  typeOptions: DashboardTypeOption[],
  fallbackOptions: KpiFilterOption[],
) {
  if (selectedType === ALL_FILTER_VALUE) {
    return fallbackOptions
  }

  const matchedType = typeOptions.find((option) => option.value === selectedType)
  if (!matchedType) {
    return [{ value: ALL_FILTER_VALUE, label: '全部' }]
  }

  return normalizeModuleOptions(matchedType.modules)
}

export function buildTypeOverviewScopes(typeOptions: DashboardTypeOption[]): KpiProgressScope[] {
  const orderedTypeValues = [
    ...PREFERRED_TYPE_ORDER.filter((value) =>
      typeOptions.some((option) => option.value === value),
    ),
    ...typeOptions
      .map((option) => option.value)
      .filter((value) => !PREFERRED_TYPE_ORDER.includes(value)),
  ]

  return orderedTypeValues.map((value) => ({
    selectedType: value,
    selectedModule: ALL_FILTER_VALUE,
  }))
}

export function buildModuleOverviewScopes(
  selectedType: string,
  typeOptions: DashboardTypeOption[],
): KpiProgressScope[] {
  if (selectedType === ALL_FILTER_VALUE) {
    return []
  }

  const matchedType = typeOptions.find((option) => option.value === selectedType)
  if (!matchedType) {
    return []
  }

  return normalizeModuleOptions(matchedType.modules).map((option) => ({
    selectedType,
    selectedModule: option.value,
  }))
}

export function buildModalScopeKind(selectedType: string): KpiModalScopeKind {
  return selectedType === ALL_FILTER_VALUE ? 'type' : 'module'
}

function dedupeScopes(scopes: KpiProgressScope[]) {
  const scopeMap = new Map<string, KpiProgressScope>()
  for (const scope of scopes) {
    scopeMap.set(buildScopeKey(scope), scope)
  }
  return Array.from(scopeMap.values())
}

export function useKpiProgressPage(initialFilters?: Partial<KpiProgressFilters>) {
  const [filters, setFilters] = useState<KpiProgressFilters>(
    buildDefaultKpiFilters(initialFilters),
  )
  const [targetsPayload, setTargetsPayload] = useState<KpiTargetsPayload>({
    targetMonth: filters.targetMonth,
    items: [],
    filterOptions: {
      typeOptions: [{ value: ALL_FILTER_VALUE, label: '全部' }],
      moduleOptions: [{ value: ALL_FILTER_VALUE, label: '全部' }],
    },
    metricOptions: [],
  })
  const [currentDetailPayload, setCurrentDetailPayload] = useState<KpiProgressPayload>(
    buildEmptyProgressPayload(filters),
  )
  const [typeOverviewPayloads, setTypeOverviewPayloads] = useState<KpiProgressPayload[]>([])
  const [moduleOverviewPayloads, setModuleOverviewPayloads] = useState<KpiProgressPayload[]>([])
  const [modalScopePayloads, setModalScopePayloads] = useState<KpiProgressPayload[]>([])
  const [modalScopeKind, setModalScopeKind] = useState<KpiModalScopeKind>('type')
  const [draft, setDraft] = useState<KpiTargetDraft>(DEFAULT_KPI_TARGET_DRAFT)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadSeed, setReloadSeed] = useState(0)
  const { targetMonth, selectedType, selectedModule } = filters

  useEffect(() => {
    let active = true

    async function load() {
      setLoading(true)
      setErrorMessage(null)

      try {
        const currentFilters: KpiProgressFilters = {
          targetMonth,
          selectedType,
          selectedModule,
        }
        const dateRange = buildMonthDateRange(targetMonth)
        const [targets, dashboardMetaResult] = await Promise.all([
          fetchKpiTargets(targetMonth),
          fetchDashboardMeta({
            startDate: dateRange.startDate,
            endDate: dateRange.endDate,
            quickValue: 'thisMonth',
          }),
        ])

        const dashboardTypeOptions = dashboardMetaResult.payload.typeOptions ?? []
        const typeOverviewScopes = buildTypeOverviewScopes(dashboardTypeOptions)
        const moduleOverviewScopes = buildModuleOverviewScopes(
          selectedType,
          dashboardTypeOptions,
        )
        const detailScope: KpiProgressScope = {
          selectedType,
          selectedModule,
        }
        const combinedScopes = dedupeScopes([
          detailScope,
          ...typeOverviewScopes,
          ...moduleOverviewScopes,
        ])
        const progressList = await Promise.all(
          combinedScopes.map((scope) =>
            fetchKpiProgress(
              targetMonth,
              scope.selectedType,
              scope.selectedModule,
            ),
          ),
        )
        const normalizedProgressList = progressList.map((payload) =>
          ensureFixedMetricItems(payload, targets.metricOptions),
        )
        const progressMap = new Map(
          normalizedProgressList.map((payload) => [
            buildScopeKey({
              selectedType: payload.selectedType,
              selectedModule: payload.selectedModule,
            }),
            payload,
          ] as const),
        )
        const detailPayload = progressMap.get(buildScopeKey(detailScope))
          ?? buildEmptyProgressPayload(currentFilters)
        const typeOverviewItems = typeOverviewScopes
          .map((scope) => progressMap.get(buildScopeKey(scope)))
          .filter((payload): payload is KpiProgressPayload => Boolean(payload))
        const moduleOverviewItems = moduleOverviewScopes
          .map((scope) => progressMap.get(buildScopeKey(scope)))
          .filter((payload): payload is KpiProgressPayload => Boolean(payload))
        const nextModalScopeKind = buildModalScopeKind(selectedType)

        if (!active) {
          return
        }

        setTargetsPayload({
          ...targets,
          filterOptions: {
            typeOptions: buildTypeFilterOptions(dashboardTypeOptions),
            moduleOptions: buildModuleFilterOptions(
              selectedType,
              dashboardTypeOptions,
              targets.filterOptions.moduleOptions,
            ),
          },
        })
        setCurrentDetailPayload(detailPayload)
        setTypeOverviewPayloads(typeOverviewItems)
        setModuleOverviewPayloads(moduleOverviewItems)
        setModalScopeKind(nextModalScopeKind)
        setModalScopePayloads(
          nextModalScopeKind === 'type' ? typeOverviewItems : moduleOverviewItems,
        )

        const matchedMetric = targets.metricOptions.find((item) => item.value === draft.metricKey)
        if (matchedMetric) {
          setDraft((current) => ({
            ...current,
            metricLabel: matchedMetric.label,
            goalDirection: matchedMetric.goalDirection,
          }))
        }
      } catch (error) {
        if (!active) {
          return
        }

        setErrorMessage(
          error instanceof Error ? error.message : 'KPI 数据加载失败。',
        )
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
  }, [draft.metricKey, reloadSeed, selectedModule, selectedType, targetMonth])

  function updateFilter<Key extends keyof KpiProgressFilters>(
    key: Key,
    value: KpiProgressFilters[Key],
  ) {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  function updateDraft<Key extends keyof KpiTargetDraft>(key: Key, value: KpiTargetDraft[Key]) {
    setDraft((current) => {
      const next = { ...current, [key]: value }
      if (key === 'metricKey') {
        const matchedMetric = targetsPayload.metricOptions.find((item) => item.value === value)
        if (matchedMetric) {
          next.metricLabel = matchedMetric.label
          next.goalDirection = matchedMetric.goalDirection
        }
      }
      return next
    })
  }

  async function saveTarget() {
    setSaving(true)
    setErrorMessage(null)
    try {
      await upsertKpiTarget(targetMonth, draft)
      setDraft(DEFAULT_KPI_TARGET_DRAFT)
      setReloadSeed((current) => current + 1)
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'KPI 指标保存失败。',
      )
    } finally {
      setSaving(false)
    }
  }

  async function removeTarget(id: number) {
    setSaving(true)
    setErrorMessage(null)
    try {
      await deleteKpiTarget(id)
      setReloadSeed((current) => current + 1)
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'KPI 指标删除失败。',
      )
    } finally {
      setSaving(false)
    }
  }

  return {
    filters,
    targetsPayload,
    currentDetailPayload,
    typeOverviewPayloads,
    moduleOverviewPayloads,
    modalScopePayloads,
    modalScopeKind,
    draft,
    loading,
    saving,
    errorMessage,
    updateFilter,
    updateDraft,
    saveTarget,
    removeTarget,
    reload: () => setReloadSeed((current) => current + 1),
  }
}

import { useEffect, useState } from 'react'
import { buildDefaultKpiFilters, DEFAULT_KPI_TARGET_DRAFT } from '../constants'
import {
  deleteKpiTarget,
  fetchKpiProgress,
  fetchKpiTargets,
  upsertKpiTarget,
} from '../services/api'
import type {
  KpiProgressFilters,
  KpiProgressPayload,
  KpiTargetDraft,
  KpiTargetsPayload,
} from '../types'

export function useKpiProgressPage() {
  const [filters, setFilters] = useState<KpiProgressFilters>(buildDefaultKpiFilters())
  const [targetsPayload, setTargetsPayload] = useState<KpiTargetsPayload>({
    targetMonth: filters.targetMonth,
    items: [],
    filterOptions: {
      typeOptions: [{ value: 'all', label: '全部' }],
      moduleOptions: [{ value: 'all', label: '全部' }],
    },
    metricOptions: [],
  })
  const [progressPayload, setProgressPayload] = useState<KpiProgressPayload>({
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
      typeOptions: [{ value: 'all', label: '全部' }],
      moduleOptions: [{ value: 'all', label: '全部' }],
    },
    metricOptions: [],
    actualDateRange: {
      startDate: '',
      endDate: '',
    },
  })
  const [draft, setDraft] = useState<KpiTargetDraft>(DEFAULT_KPI_TARGET_DRAFT)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadSeed, setReloadSeed] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setErrorMessage(null)

    async function load() {
      try {
        const [targets, progress] = await Promise.all([
          fetchKpiTargets(filters.targetMonth),
          fetchKpiProgress(filters.targetMonth, filters.selectedType, filters.selectedModule),
        ])
        if (!active) {
          return
        }
        setTargetsPayload(targets)
        setProgressPayload(progress)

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
        setErrorMessage(error instanceof Error ? error.message : 'KPI 数据加载失败。')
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
  }, [draft.metricKey, filters, reloadSeed])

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
      await upsertKpiTarget(filters.targetMonth, draft)
      setDraft(DEFAULT_KPI_TARGET_DRAFT)
      setReloadSeed((current) => current + 1)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'KPI 目标保存失败。')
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
      setErrorMessage(error instanceof Error ? error.message : 'KPI 目标删除失败。')
    } finally {
      setSaving(false)
    }
  }

  return {
    filters,
    targetsPayload,
    progressPayload,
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

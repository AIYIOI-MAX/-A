import { useEffect, useState } from 'react'
import { buildDefaultRecommendationFilters, normalizeRecommendationFilters } from '../constants'
import {
  fetchMaterialRecommendations,
  fetchMaterialRecommendationsFilterOptions,
} from '../services/api'
import type {
  MaterialRecommendationsFilterOptions,
  MaterialRecommendationsFilters,
  MaterialRecommendationsResponse,
} from '../types'

export function useMaterialRecommendationsPage(initialFilters?: MaterialRecommendationsFilters) {
  const [filters, setFilters] = useState<MaterialRecommendationsFilters>(
    normalizeRecommendationFilters(initialFilters ?? buildDefaultRecommendationFilters()),
  )
  const [data, setData] = useState<MaterialRecommendationsResponse>({
    summary: {
      stopSuggestionCount: 0,
      retrySuggestionCount: 0,
      highPrioritySuggestionCount: 0,
    },
    stopSuggestions: [],
    retrySuggestions: [],
  })
  const [filterOptions, setFilterOptions] = useState<MaterialRecommendationsFilterOptions>({
    typeOptions: [{ value: 'all', label: '全部' }],
    moduleOptions: [{ value: 'all', label: '全部' }],
  })
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadSeed, setReloadSeed] = useState(0)
  const [autoHydratedMeta, setAutoHydratedMeta] = useState(false)

  useEffect(() => {
    let active = true

    async function loadFilterOptions() {
      try {
        const result = await fetchMaterialRecommendationsFilterOptions({
          startDate: filters.startDate,
          endDate: filters.endDate,
        })
        if (!active) {
          return
        }
        setFilterOptions(result)
      } catch {
        if (!active) {
          return
        }
        setFilterOptions({
          typeOptions: [{ value: 'all', label: '全部' }],
          moduleOptions: [{ value: 'all', label: '全部' }],
        })
      }
    }

    void loadFilterOptions()
    return () => {
      active = false
    }
  }, [filters.endDate, filters.startDate])

  useEffect(() => {
    let active = true
    setLoading(true)
    setErrorMessage(null)

    async function load() {
      try {
        const result = await fetchMaterialRecommendations(filters)
        if (!active) {
          return
        }
        setData(result)
      } catch (error) {
        if (!active) {
          return
        }
        setErrorMessage(error instanceof Error ? error.message : '素材投放建议加载失败。')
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

  useEffect(() => {
    setAutoHydratedMeta(false)
  }, [
    filters.startDate,
    filters.endDate,
    filters.judgmentDate,
    filters.selectedType,
    filters.selectedModule,
  ])

  useEffect(() => {
    if (loading || autoHydratedMeta) {
      return
    }

    const items = [...data.stopSuggestions, ...data.retrySuggestions]
    if (items.length === 0) {
      return
    }

    const isLegacyShape = items.every(
      (item) =>
        item.firstOnlineDate == null
        && item.lastOnlineDate == null
        && item.currentRoundStartDate == null
        && item.historicalPlanCount == null,
    )

    if (!isLegacyShape) {
      return
    }

    setAutoHydratedMeta(true)
    setReloadSeed((current) => current + 1)
  }, [autoHydratedMeta, data.retrySuggestions, data.stopSuggestions, loading])

  function updateFilter<Key extends keyof MaterialRecommendationsFilters>(
    key: Key,
    value: MaterialRecommendationsFilters[Key],
  ) {
    setFilters((current) =>
      normalizeRecommendationFilters({
        ...current,
        [key]: value,
      }),
    )
  }

  return {
    filters,
    filterOptions,
    data,
    loading,
    errorMessage,
    updateFilter,
    reload: () => setReloadSeed((current) => current + 1),
  }
}

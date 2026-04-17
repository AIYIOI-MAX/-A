import { useEffect, useState } from 'react'
import { buildDefaultRecommendationFilters } from '../constants'
import {
  fetchMaterialRecommendations,
  fetchMaterialRecommendationsFilterOptions,
} from '../services/api'
import type {
  MaterialRecommendationsFilterOptions,
  MaterialRecommendationsFilters,
  MaterialRecommendationsResponse,
} from '../types'

export function useMaterialRecommendationsPage() {
  const [filters, setFilters] = useState<MaterialRecommendationsFilters>(
    buildDefaultRecommendationFilters(),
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

  function updateFilter<Key extends keyof MaterialRecommendationsFilters>(
    key: Key,
    value: MaterialRecommendationsFilters[Key],
  ) {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  function updateDateRange(value: { startDate: string; endDate: string }) {
    setFilters((current) => ({
      ...current,
      startDate: value.startDate,
      endDate: value.endDate,
      judgmentDate:
        current.judgmentDate < value.startDate || current.judgmentDate > value.endDate
          ? value.endDate
          : current.judgmentDate,
    }))
  }

  return {
    filters,
    filterOptions,
    data,
    loading,
    errorMessage,
    updateFilter,
    updateDateRange,
    reload: () => setReloadSeed((current) => current + 1),
  }
}

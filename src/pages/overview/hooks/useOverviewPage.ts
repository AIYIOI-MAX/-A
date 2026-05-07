import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ALL_FILTER_VALUE, DEFAULT_SORT_STATE, buildDefaultOverviewFilters } from '../constants'
import { useOverviewMetricSchemes } from './useOverviewMetricSchemes'
import {
  fetchOverviewMaterialDetail,
  fetchOverviewFilterOptions,
  fetchOverviewMaterials,
} from '../services/materialService'
import type {
  OverviewFilters,
  OverviewFilterTypeOption,
  OverviewMaterialDetail,
  OverviewMaterialRecord,
  OverviewSortField,
  OverviewSortState,
} from '../types'

const PAGE_SIZE = 50
const KEYWORD_DEBOUNCE_MS = 400

type DetailQueryFilters = Pick<
  OverviewFilters,
  'startDate' | 'endDate' | 'judgmentDate' | 'selectedType' | 'selectedModule'
>

type MaterialQueryFilters = Pick<
  OverviewFilters,
  'startDate' | 'endDate' | 'judgmentDate' | 'selectedType' | 'selectedModule' | 'keyword'
>

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debouncedValue, setDebouncedValue] = useState(value)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedValue(value)
    }, delayMs)

    return () => {
      window.clearTimeout(timer)
    }
  }, [delayMs, value])

  return debouncedValue
}

function buildDetailCacheKey(
  filters: DetailQueryFilters,
  canonicalMaterialName: string,
) {
  return JSON.stringify({
    startDate: filters.startDate,
    endDate: filters.endDate,
    judgmentDate: filters.judgmentDate,
    selectedType: filters.selectedType || ALL_FILTER_VALUE,
    selectedModule: filters.selectedModule || ALL_FILTER_VALUE,
    canonicalMaterialName: canonicalMaterialName.trim(),
  })
}

function buildFiltersFromSearchParams(searchParams: URLSearchParams): OverviewFilters {
  const defaults = buildDefaultOverviewFilters()
  const startDate = searchParams.get('startDate')?.trim() || defaults.startDate
  const endDate = searchParams.get('endDate')?.trim() || defaults.endDate
  const judgmentDate =
    searchParams.get('judgmentDate')?.trim()
    || clampJudgmentDate(defaults.judgmentDate, startDate, endDate)

  return {
    ...defaults,
    startDate,
    endDate,
    judgmentDate: clampJudgmentDate(judgmentDate, startDate, endDate),
    selectedType: searchParams.get('selectedType')?.trim() || defaults.selectedType,
    selectedModule: searchParams.get('selectedModule')?.trim() || defaults.selectedModule,
  }
}

function clampJudgmentDate(value: string, startDate: string, endDate: string) {
  if (!value || value < startDate) {
    return startDate
  }

  if (value > endDate) {
    return endDate
  }

  return value
}

function filterMaterials(
  materials: OverviewMaterialRecord[],
  filters: Pick<OverviewFilters, 'selectedStatus' | 'selectedTag'>,
) {
  return materials.filter((material) => {
    if (filters.selectedStatus !== ALL_FILTER_VALUE && material.status !== filters.selectedStatus) {
      return false
    }

    if (filters.selectedTag !== ALL_FILTER_VALUE && material.tag !== filters.selectedTag) {
      return false
    }

    return true
  })
}

function getComparableValue(
  material: OverviewMaterialRecord,
  field: OverviewSortField,
) {
  switch (field) {
    case 'finalScore':
      return material.finalScore
    case 'firstOnlineDate':
      return material.firstOnlineDate
    case 'lastOnlineDate':
      return material.lastOnlineDate
    default:
      return material[field]
  }
}

function compareNullable(
  left: number | string | null | undefined,
  right: number | string | null | undefined,
) {
  if (left === null || left === undefined || left === '') {
    return right === null || right === undefined || right === '' ? 0 : 1
  }

  if (right === null || right === undefined || right === '') {
    return -1
  }

  if (typeof left === 'number' && typeof right === 'number') {
    return left - right
  }

  return String(left).localeCompare(String(right), 'zh-CN')
}

function isComparableValueEmpty(value: number | string | null | undefined) {
  return value === null || value === undefined || value === ''
}

function sortMaterials(
  materials: OverviewMaterialRecord[],
  sortState: OverviewSortState,
) {
  return [...materials].sort((left, right) => {
    const leftValue = getComparableValue(left, sortState.field)
    const rightValue = getComparableValue(right, sortState.field)

    if (sortState.field === 'finalScore') {
      const leftIsEmpty = isComparableValueEmpty(leftValue)
      const rightIsEmpty = isComparableValueEmpty(rightValue)

      if (leftIsEmpty || rightIsEmpty) {
        if (leftIsEmpty && rightIsEmpty) {
          return left.primaryMaterialName.localeCompare(right.primaryMaterialName, 'zh-CN')
        }

        return leftIsEmpty ? 1 : -1
      }
    }

    const result = compareNullable(leftValue, rightValue)

    if (result === 0) {
      return left.primaryMaterialName.localeCompare(right.primaryMaterialName, 'zh-CN')
    }

    return sortState.direction === 'asc' ? result : -result
  })
}

export function useOverviewPage() {
  const [searchParams] = useSearchParams()
  const {
    defaultScheme,
    customSchemes,
    activeSchemeId,
    activeSchemeName,
    activeSchemeSource,
    selectedMetricKeys,
    applyMetricScheme,
    applyTemporaryMetricScheme,
    createMetricScheme,
    overwriteMetricScheme,
    deleteMetricScheme,
  } = useOverviewMetricSchemes()
  const urlDrivenFilters = useMemo(
    () => buildFiltersFromSearchParams(searchParams),
    [searchParams],
  )
  const requestedMaterialFromUrl = searchParams.get('material')?.trim() || ''
  const [filters, setFilters] = useState<OverviewFilters>(() => urlDrivenFilters)
  const [sortState, setSortState] = useState<OverviewSortState>(DEFAULT_SORT_STATE)
  const [materialRows, setMaterialRows] = useState<OverviewMaterialRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [selectedCanonicalMaterialName, setSelectedCanonicalMaterialName] =
    useState<string | null>(null)
  const [materialDetail, setMaterialDetail] = useState<OverviewMaterialDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailErrorMessage, setDetailErrorMessage] = useState<string | null>(null)
  const [detailReloadSeed, setDetailReloadSeed] = useState(0)
  const [filterTypeOptions, setFilterTypeOptions] = useState<OverviewFilterTypeOption[]>([])
  const [reloadSeed, setReloadSeed] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const detailCacheRef = useRef<Map<string, OverviewMaterialDetail>>(new Map())
  const autoOpenedMaterialKeyRef = useRef<string | null>(null)

  const debouncedKeyword = useDebouncedValue(filters.keyword, KEYWORD_DEBOUNCE_MS)
  const materialRequestFilters = useMemo(
    (): MaterialQueryFilters => ({
      startDate: filters.startDate,
      endDate: filters.endDate,
      judgmentDate: filters.judgmentDate,
      selectedType: filters.selectedType,
      selectedModule: filters.selectedModule,
      keyword: debouncedKeyword,
    }),
    [
      debouncedKeyword,
      filters.endDate,
      filters.judgmentDate,
      filters.selectedModule,
      filters.selectedType,
      filters.startDate,
    ],
  )
  const detailFilters = useMemo(
    (): DetailQueryFilters => ({
      startDate: filters.startDate,
      endDate: filters.endDate,
      judgmentDate: filters.judgmentDate,
      selectedType: filters.selectedType || ALL_FILTER_VALUE,
      selectedModule: filters.selectedModule || ALL_FILTER_VALUE,
    }),
    [
      filters.endDate,
      filters.judgmentDate,
      filters.selectedModule,
      filters.selectedType,
      filters.startDate,
    ],
  )
  const detailFiltersKey = [
    detailFilters.startDate,
    detailFilters.endDate,
    detailFilters.judgmentDate,
    detailFilters.selectedType,
    detailFilters.selectedModule,
  ].join('|')

  useEffect(() => {
    let isActive = true

    async function loadFilterOptions() {
      try {
        const response = await fetchOverviewFilterOptions({
          startDate: filters.startDate,
          endDate: filters.endDate,
        })

        if (!isActive) {
          return
        }

        setFilterTypeOptions(response)
      } catch {
        if (!isActive) {
          return
        }

        setFilterTypeOptions([])
      }
    }

    void loadFilterOptions()

    return () => {
      isActive = false
    }
  }, [filters.endDate, filters.startDate])

  useEffect(() => {
    setFilters((current) => ({
      ...current,
      ...urlDrivenFilters,
    }))
  }, [urlDrivenFilters])

  useEffect(() => {
    if (filterTypeOptions.length === 0) {
      return
    }

    const fallbackTypeOption = filterTypeOptions[0]
    const activeTypeOption =
      filterTypeOptions.find((item) => item.value === filters.selectedType)
      ?? fallbackTypeOption

    if (!activeTypeOption) {
      return
    }

    if (activeTypeOption.value !== filters.selectedType) {
      setFilters((current) => ({
        ...current,
        selectedType: activeTypeOption.value,
        selectedModule: ALL_FILTER_VALUE,
      }))
      return
    }

    if (activeTypeOption.value === ALL_FILTER_VALUE) {
      if (filters.selectedModule !== ALL_FILTER_VALUE) {
        setFilters((current) => ({
          ...current,
          selectedModule: ALL_FILTER_VALUE,
        }))
      }
      return
    }

    const validModuleValues = new Set(activeTypeOption.modules.map((item) => item.value))
    if (!validModuleValues.has(filters.selectedModule)) {
      setFilters((current) => ({
        ...current,
        selectedModule: ALL_FILTER_VALUE,
      }))
    }
  }, [filterTypeOptions, filters.selectedModule, filters.selectedType])

  useEffect(() => {
    let isActive = true

    setCurrentPage(1)

    async function loadMaterials() {
      setLoading(true)
      setErrorMessage(null)

      try {
        const response = await fetchOverviewMaterials(materialRequestFilters)

        if (!isActive) {
          return
        }

        setMaterialRows(response)
      } catch (error) {
        if (!isActive) {
          return
        }

        const message =
          error instanceof Error ? error.message : '素材数据加载失败，请稍后重试。'
        setMaterialRows([])
        setErrorMessage(message)
      } finally {
        if (isActive) {
          setLoading(false)
        }
      }
    }

    void loadMaterials()

    return () => {
      isActive = false
    }
  }, [materialRequestFilters, reloadSeed])

  useEffect(() => {
    if (!selectedCanonicalMaterialName) {
      return undefined
    }

    const canonicalMaterialName = selectedCanonicalMaterialName
    const cacheKey = buildDetailCacheKey(detailFilters, canonicalMaterialName)
    const cachedDetail = detailCacheRef.current.get(cacheKey)

    setDetailErrorMessage(null)

    if (cachedDetail) {
      setMaterialDetail(cachedDetail)
      setDetailLoading(false)
      return undefined
    }

    let isActive = true
    setMaterialDetail(null)
    setDetailLoading(true)

    async function loadMaterialDetail() {
      try {
        const response = await fetchOverviewMaterialDetail(
          detailFilters,
          canonicalMaterialName,
        )

        if (!isActive) {
          return
        }

        detailCacheRef.current.set(cacheKey, response)
        setMaterialDetail(response)
      } catch (error) {
        if (!isActive) {
          return
        }

        const message =
          error instanceof Error ? error.message : '素材诊断加载失败，请稍后重试。'
        setMaterialDetail(null)
        setDetailErrorMessage(message)
      } finally {
        if (isActive) {
          setDetailLoading(false)
        }
      }
    }

    void loadMaterialDetail()

    return () => {
      isActive = false
    }
  }, [detailFilters, detailReloadSeed, selectedCanonicalMaterialName])

  const filteredMaterials = useMemo(
    () =>
      filterMaterials(materialRows, {
        selectedStatus: filters.selectedStatus,
        selectedTag: filters.selectedTag,
      }),
    [filters.selectedStatus, filters.selectedTag, materialRows],
  )

  const sortedMaterials = useMemo(
    () => sortMaterials(filteredMaterials, sortState),
    [filteredMaterials, sortState],
  )

  const pageCount = useMemo(
    () => Math.max(1, Math.ceil(sortedMaterials.length / PAGE_SIZE)),
    [sortedMaterials.length],
  )

  useEffect(() => {
    setCurrentPage((current) => {
      if (sortedMaterials.length === 0) {
        return 1
      }

      return Math.min(current, pageCount)
    })
  }, [pageCount, sortedMaterials.length])

  useEffect(() => {
    setCurrentPage(1)
  }, [filters.selectedStatus, filters.selectedTag, selectedMetricKeys])

  const materials = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE
    return sortedMaterials.slice(startIndex, startIndex + PAGE_SIZE)
  }, [currentPage, sortedMaterials])

  const selectedMaterialPreview =
    sortedMaterials.find(
      (item) => item.canonicalMaterialName === selectedCanonicalMaterialName,
    ) ?? null

  const activeTypeOption = useMemo(
    () =>
      filterTypeOptions.find((item) => item.value === filters.selectedType)
      ?? filterTypeOptions[0]
      ?? null,
    [filterTypeOptions, filters.selectedType],
  )

  const typeOptions = useMemo(
    () =>
      filterTypeOptions.length > 0
        ? filterTypeOptions.map((item) => item.value)
        : [ALL_FILTER_VALUE],
    [filterTypeOptions],
  )

  const moduleOptions = useMemo(
    () => activeTypeOption?.modules.map((item) => item.value) ?? [ALL_FILTER_VALUE],
    [activeTypeOption],
  )

  function updateFilter<Key extends keyof OverviewFilters>(
    key: Key,
    value: OverviewFilters[Key],
  ) {
    setFilters((current) => {
      if (key === 'selectedType') {
        return {
          ...current,
          selectedType: value as OverviewFilters['selectedType'],
          selectedModule: ALL_FILTER_VALUE,
        }
      }

      return {
        ...current,
        [key]: value,
      }
    })
  }

  function updateDateRange(value: { startDate: string; endDate: string }) {
    setFilters((current) => ({
      ...current,
      startDate: value.startDate,
      endDate: value.endDate,
      judgmentDate: value.endDate,
    }))
  }

  function resetFilters() {
    setFilters(buildDefaultOverviewFilters())
    setSortState(DEFAULT_SORT_STATE)
  }

  function retry() {
    setReloadSeed((current) => current + 1)
  }

  function openDetail(canonicalMaterialName: string) {
    const nextValue = canonicalMaterialName.trim()
    if (!nextValue) {
      return
    }

    const cacheKey = buildDetailCacheKey(detailFilters, nextValue)
    const cachedDetail = detailCacheRef.current.get(cacheKey) ?? null

    setSelectedCanonicalMaterialName(nextValue)
    setMaterialDetail(cachedDetail)
    setDetailErrorMessage(null)
    setDetailLoading(cachedDetail === null)
  }

  useEffect(() => {
    if (!selectedCanonicalMaterialName || loading || errorMessage) {
      return
    }

    const selectedExistsInFilteredResults = filteredMaterials.some(
      (item) => item.canonicalMaterialName === selectedCanonicalMaterialName,
    )

    if (!selectedExistsInFilteredResults) {
      setSelectedCanonicalMaterialName(null)
      setMaterialDetail(null)
      setDetailErrorMessage(null)
      setDetailLoading(false)
    }
  }, [errorMessage, filteredMaterials, loading, selectedCanonicalMaterialName])

  useEffect(() => {
    if (!requestedMaterialFromUrl || loading || !!errorMessage) {
      return
    }

    const target = materialRows.find(
      (item) => item.canonicalMaterialName === requestedMaterialFromUrl,
    )
    if (!target) {
      return
    }

    const autoOpenKey = `${requestedMaterialFromUrl}|${detailFiltersKey}`
    if (autoOpenedMaterialKeyRef.current === autoOpenKey) {
      return
    }

    autoOpenedMaterialKeyRef.current = autoOpenKey
    const cacheKey = buildDetailCacheKey(detailFilters, target.canonicalMaterialName)
    const cachedDetail = detailCacheRef.current.get(cacheKey) ?? null
    setSelectedCanonicalMaterialName(target.canonicalMaterialName)
    setMaterialDetail(cachedDetail)
    setDetailErrorMessage(null)
    setDetailLoading(cachedDetail === null)
  }, [
    detailFilters,
    detailFiltersKey,
    errorMessage,
    loading,
    materialRows,
    requestedMaterialFromUrl,
  ])

  function closeDetail() {
    setSelectedCanonicalMaterialName(null)
    setMaterialDetail(null)
    setDetailErrorMessage(null)
    setDetailLoading(false)
  }

  function retryDetail() {
    if (!selectedCanonicalMaterialName) {
      return
    }

    const cacheKey = buildDetailCacheKey(detailFilters, selectedCanonicalMaterialName)
    detailCacheRef.current.delete(cacheKey)
    setMaterialDetail(null)
    setDetailErrorMessage(null)
    setDetailLoading(true)
    setDetailReloadSeed((current) => current + 1)
  }

  function goToPage(page: number) {
    const nextPage = Math.min(Math.max(page, 1), pageCount)
    setCurrentPage(nextPage)
  }

  function updateSort(field: OverviewSortField) {
    setSortState((current) => {
      if (current.field === field) {
        return {
          field,
          direction: current.direction === 'desc' ? 'asc' : 'desc',
        }
      }

      return {
        field,
        direction: 'desc',
      }
    })
  }

  return {
    filters,
    defaultMetricScheme: defaultScheme,
    customMetricSchemes: customSchemes,
    activeMetricSchemeId: activeSchemeId,
    activeMetricSchemeName: activeSchemeName,
    activeMetricSchemeSource: activeSchemeSource,
    selectedMetricKeys,
    sortState,
    loading,
    errorMessage,
    materials,
    totalMaterials: sortedMaterials.length,
    currentPage,
    pageCount,
    pageSize: PAGE_SIZE,
    selectedCanonicalMaterialName,
    selectedMaterialPreview,
    materialDetail,
    detailLoading,
    detailErrorMessage,
    typeOptions,
    moduleOptions,
    updateFilter,
    updateDateRange,
    updateSort,
    applyMetricScheme,
    applyTemporaryMetricScheme,
    createMetricScheme,
    overwriteMetricScheme,
    deleteMetricScheme,
    resetFilters,
    openDetail,
    closeDetail,
    retry,
    retryDetail,
    goToPage,
  }
}

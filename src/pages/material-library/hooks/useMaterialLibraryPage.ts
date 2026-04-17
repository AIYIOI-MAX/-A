import { useEffect, useMemo, useState } from 'react'
import {
  DEFAULT_MAINTENANCE_STATUS_OPTIONS,
  DEFAULT_MATERIAL_LIBRARY_FILTERS,
} from '../constants'
import {
  batchUpsertMaterialLibraryClassification,
  fetchMaterialLibraryMaterials,
  upsertMaterialLibraryClassification,
} from '../services/api'
import type {
  MaterialClassificationPayload,
  MaterialLibraryFilterOptions,
  MaterialLibraryFilters,
  MaterialLibraryItem,
} from '../types'

type EditableField = 'editorName' | 'copywriterName' | 'manualType' | 'remark'

function buildClassificationPayload(item: MaterialLibraryItem): MaterialClassificationPayload {
  return {
    canonicalMaterialName: item.canonicalMaterialName,
    primaryMaterialName: item.primaryMaterialName,
    editorName: item.editorName,
    copywriterName: item.copywriterName,
    manualType: item.manualType,
    remark: item.remark,
  }
}

export function useMaterialLibraryPage() {
  const [filters, setFilters] = useState<MaterialLibraryFilters>(DEFAULT_MATERIAL_LIBRARY_FILTERS)
  const [items, setItems] = useState<MaterialLibraryItem[]>([])
  const [filterOptions, setFilterOptions] = useState<MaterialLibraryFilterOptions>({
    typeOptions: [{ value: 'all', label: '全部' }],
    moduleOptions: [{ value: 'all', label: '全部' }],
    maintenanceStatusOptions: DEFAULT_MAINTENANCE_STATUS_OPTIONS,
  })
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: DEFAULT_MATERIAL_LIBRARY_FILTERS.pageSize,
    total: 0,
    pageCount: 1,
  })
  const [draftMap, setDraftMap] = useState<Record<string, Partial<MaterialLibraryItem>>>({})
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
        const result = await fetchMaterialLibraryMaterials(filters)
        if (!active) {
          return
        }
        setItems(result.items)
        setPagination(result.pagination)
        setFilterOptions(result.filterOptions)
      } catch (error) {
        if (!active) {
          return
        }
        setItems([])
        setErrorMessage(error instanceof Error ? error.message : '素材分类数据加载失败。')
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

  const displayedItems = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        ...(draftMap[item.canonicalMaterialName] ?? {}),
      })),
    [draftMap, items],
  )

  const dirtyCount = useMemo(() => Object.keys(draftMap).length, [draftMap])

  function updateFilter<Key extends keyof MaterialLibraryFilters>(
    key: Key,
    value: MaterialLibraryFilters[Key],
  ) {
    setFilters((current) => {
      if (key === 'page') {
        return {
          ...current,
          page: Number(value),
        }
      }

      return {
        ...current,
        [key]: value,
        page: 1,
      }
    })
  }

  function resetFilters() {
    setFilters(DEFAULT_MATERIAL_LIBRARY_FILTERS)
  }

  function updateDraft(
    canonicalMaterialName: string,
    field: EditableField,
    value: string,
  ) {
    setDraftMap((current) => ({
      ...current,
      [canonicalMaterialName]: {
        ...(current[canonicalMaterialName] ?? {}),
        [field]: value,
      },
    }))
  }

  async function saveRow(canonicalMaterialName: string) {
    const target = displayedItems.find((item) => item.canonicalMaterialName === canonicalMaterialName)
    if (!target) {
      return
    }

    setSaving(true)
    setErrorMessage(null)
    try {
      await upsertMaterialLibraryClassification(buildClassificationPayload(target))
      setDraftMap((current) => {
        const next = { ...current }
        delete next[canonicalMaterialName]
        return next
      })
      setReloadSeed((current) => current + 1)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '素材分类保存失败。')
    } finally {
      setSaving(false)
    }
  }

  async function saveAll() {
    if (dirtyCount === 0) {
      return
    }

    const dirtyItems = displayedItems.filter((item) => draftMap[item.canonicalMaterialName])
    setSaving(true)
    setErrorMessage(null)
    try {
      await batchUpsertMaterialLibraryClassification(
        dirtyItems.map((item) => buildClassificationPayload(item)),
      )
      setDraftMap({})
      setReloadSeed((current) => current + 1)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '批量保存失败。')
    } finally {
      setSaving(false)
    }
  }

  function reload() {
    setReloadSeed((current) => current + 1)
  }

  return {
    filters,
    items: displayedItems,
    filterOptions,
    pagination,
    loading,
    saving,
    errorMessage,
    dirtyCount,
    updateFilter,
    updateDraft,
    resetFilters,
    saveRow,
    saveAll,
    reload,
  }
}

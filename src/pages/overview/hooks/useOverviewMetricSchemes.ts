import { useEffect, useMemo, useState } from 'react'
import type {
  OverviewMetricKey,
} from '../types'
import {
  OVERVIEW_METRIC_SCHEME_STORAGE_CONFIG,
  createOverviewMetricSchemeId,
  readMetricSchemeStorage,
  writeMetricSchemeStorage,
  type MetricScheme,
  type MetricSchemeStorage,
  type MetricSchemeStorageConfig,
} from '../utils/metricSchemeStorage'

type UseOverviewMetricSchemesResult<Key extends string> = {
  defaultScheme: MetricScheme<Key>
  customSchemes: MetricScheme<Key>[]
  schemes: MetricScheme<Key>[]
  activeSchemeId: string
  activeSchemeName: string
  activeSchemeSource: MetricScheme<Key>['source']
  selectedMetricKeys: Key[]
  applyMetricScheme: (schemeId: string) => void
  applyTemporaryMetricScheme: (selectedMetrics: Key[]) => void
  createMetricScheme: (name: string, selectedMetrics: Key[]) => string | null
  overwriteMetricScheme: (
    schemeId: string,
    name: string,
    selectedMetrics: Key[],
  ) => string | null
  deleteMetricScheme: (schemeId: string) => string | null
}

function normalizeSchemeName(value: string) {
  return value.trim().toLocaleLowerCase('zh-CN')
}

function hasDuplicateSchemeName<Key extends string>(
  schemes: MetricScheme<Key>[],
  name: string,
  excludeId?: string,
) {
  const normalizedName = normalizeSchemeName(name)
  return schemes.some((scheme) => {
    if (excludeId && scheme.id === excludeId) {
      return false
    }

    return normalizeSchemeName(scheme.name) === normalizedName
  })
}

function buildTemporaryScheme<Key extends string>(
  selectedMetrics: Key[],
): MetricScheme<Key> {
  const now = new Date().toISOString()
  return {
    id: '__temporary__',
    name: '临时指标',
    selectedMetrics: [...selectedMetrics],
    isDefault: false,
    source: 'temporary',
    createdAt: now,
    updatedAt: now,
  }
}

export function useOverviewMetricSchemes(): UseOverviewMetricSchemesResult<OverviewMetricKey>
export function useOverviewMetricSchemes<Key extends string>(
  options: MetricSchemeStorageConfig<Key>,
): UseOverviewMetricSchemesResult<Key>
export function useOverviewMetricSchemes<Key extends string = OverviewMetricKey>(
  options?: MetricSchemeStorageConfig<Key>,
): UseOverviewMetricSchemesResult<Key> {
  const config = (options ?? OVERVIEW_METRIC_SCHEME_STORAGE_CONFIG) as MetricSchemeStorageConfig<Key>
  const [storage, setStorage] = useState<MetricSchemeStorage<Key>>(() =>
    readMetricSchemeStorage(config),
  )
  const [temporaryScheme, setTemporaryScheme] = useState<MetricScheme<Key> | null>(null)

  useEffect(() => {
    writeMetricSchemeStorage(storage, config)
  }, [config, storage])

  const defaultScheme = config.defaultScheme
  const customSchemes = storage.customSchemes
  const schemes = useMemo(
    () => [defaultScheme, ...customSchemes],
    [customSchemes, defaultScheme],
  )

  const persistedActiveScheme =
    schemes.find((item) => item.id === storage.activeSchemeId)
    ?? defaultScheme

  const activeScheme = temporaryScheme ?? persistedActiveScheme

  const selectedMetricKeys = useMemo<Key[]>(
    () => [...(activeScheme?.selectedMetrics ?? [])],
    [activeScheme],
  )

  function applyMetricScheme(schemeId: string) {
    setTemporaryScheme(null)
    setStorage((current) => {
      const exists =
        schemeId === config.defaultSchemeId
        || current.customSchemes.some((item) => item.id === schemeId)
      if (!exists) {
        return current
      }

      return {
        ...current,
        activeSchemeId: schemeId,
      }
    })
  }

  function applyTemporaryMetricScheme(selectedMetrics: Key[]) {
    setTemporaryScheme(buildTemporaryScheme(selectedMetrics))
  }

  function createMetricScheme(name: string, selectedMetrics: Key[]) {
    const trimmedName = name.trim()
    if (!trimmedName) {
      return '请输入方案名称。'
    }

    if (hasDuplicateSchemeName(schemes, trimmedName)) {
      return '方案名称已存在，请换一个名称。'
    }

    const now = new Date().toISOString()
    const nextScheme: MetricScheme<Key> = {
      id: createOverviewMetricSchemeId(),
      name: trimmedName,
      selectedMetrics: [...selectedMetrics],
      isDefault: false,
      source: 'custom',
      createdAt: now,
      updatedAt: now,
    }

    setTemporaryScheme(null)
    setStorage((current) => ({
      ...current,
      activeSchemeId: nextScheme.id,
      customSchemes: [...current.customSchemes, nextScheme],
    }))

    return null
  }

  function overwriteMetricScheme(
    schemeId: string,
    name: string,
    selectedMetrics: Key[],
  ) {
    const targetScheme = customSchemes.find((item) => item.id === schemeId)
    if (!targetScheme) {
      return '仅支持覆盖已保存的自定义模板。'
    }

    const trimmedName = name.trim()
    if (!trimmedName) {
      return '请输入方案名称。'
    }

    if (hasDuplicateSchemeName(schemes, trimmedName, schemeId)) {
      return '方案名称已存在，请换一个名称。'
    }

    setTemporaryScheme(null)
    setStorage((current) => ({
      ...current,
      activeSchemeId: schemeId,
      customSchemes: current.customSchemes.map((scheme) =>
        scheme.id === schemeId
          ? {
            ...scheme,
            name: trimmedName,
            selectedMetrics: [...selectedMetrics],
            createdAt: targetScheme.createdAt,
            updatedAt: new Date().toISOString(),
          }
          : scheme,
      ),
    }))

    return null
  }

  function deleteMetricScheme(schemeId: string) {
    if (!customSchemes.some((item) => item.id === schemeId)) {
      return '默认模板不可删除。'
    }

    setStorage((current) => ({
      ...current,
      activeSchemeId:
        current.activeSchemeId === schemeId
          ? config.defaultSchemeId
          : current.activeSchemeId,
      customSchemes: current.customSchemes.filter((scheme) => scheme.id !== schemeId),
    }))

    return null
  }

  return {
    defaultScheme,
    customSchemes,
    schemes,
    activeSchemeId: activeScheme?.id ?? config.defaultSchemeId,
    activeSchemeName: activeScheme?.name ?? '默认模板',
    activeSchemeSource: activeScheme?.source ?? 'recommended',
    selectedMetricKeys,
    applyMetricScheme,
    applyTemporaryMetricScheme,
    createMetricScheme,
    overwriteMetricScheme,
    deleteMetricScheme,
  }
}

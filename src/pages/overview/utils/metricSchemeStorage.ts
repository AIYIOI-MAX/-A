import type { OverviewMetricKey, OverviewMetricScheme, OverviewMetricSchemeStorage } from '../types'
import {
  OVERVIEW_DEFAULT_METRIC_KEYS,
  OVERVIEW_DEFAULT_SCHEME,
  OVERVIEW_DEFAULT_SCHEME_ID,
  isOverviewMetricKey,
} from './metricCatalog'

type LegacyOverviewMetricSchemeV1 = {
  id?: string
  name?: string
  metricKeys?: string[] | OverviewMetricKey[]
  updatedAt?: string
}

type LegacyOverviewMetricSchemeStorageV1 = {
  version?: 1
  activeSchemeId?: string
  schemes?: LegacyOverviewMetricSchemeV1[] | null
} | null

type LegacyOverviewMetricSchemeV2 = {
  id?: string
  name?: string
  metricKeys?: string[] | OverviewMetricKey[]
  selectedMetrics?: string[] | OverviewMetricKey[]
  updatedAt?: string
  createdAt?: string
}

type LegacyOverviewMetricSchemeStorageV2 = {
  version?: 2
  activeSchemeId?: string
  customSchemes?: LegacyOverviewMetricSchemeV2[] | null
} | null

export const OVERVIEW_METRIC_SCHEME_STORAGE_KEY = 'dy.overview.metric-schemes.v3'

export type MetricScheme<Key extends string = OverviewMetricKey> = Omit<
  OverviewMetricScheme,
  'selectedMetrics'
> & {
  selectedMetrics: Key[]
}

export type MetricSchemeStorage<Key extends string = OverviewMetricKey> = Omit<
  OverviewMetricSchemeStorage,
  'customSchemes'
> & {
  customSchemes: MetricScheme<Key>[]
}

export type MetricSchemeStorageConfig<Key extends string = OverviewMetricKey> = {
  storageKey: string
  legacyStorageKeys?: string[]
  defaultSchemeId: string
  defaultMetricKeys: readonly Key[]
  defaultScheme: MetricScheme<Key>
  isMetricKey: (value: string) => value is Key
}

export const OVERVIEW_METRIC_SCHEME_STORAGE_CONFIG: MetricSchemeStorageConfig<OverviewMetricKey> = {
  storageKey: OVERVIEW_METRIC_SCHEME_STORAGE_KEY,
  legacyStorageKeys: [
    'dy.overview.metric-schemes.v2',
    'dy.overview.metric-schemes.v1',
  ],
  defaultSchemeId: OVERVIEW_DEFAULT_SCHEME_ID,
  defaultMetricKeys: OVERVIEW_DEFAULT_METRIC_KEYS,
  defaultScheme: OVERVIEW_DEFAULT_SCHEME,
  isMetricKey: isOverviewMetricKey,
}

function nowIsoString() {
  return new Date().toISOString()
}

function sanitizeSelectedMetrics<Key extends string>(
  metricKeys: string[] | Key[] | null | undefined,
  config: MetricSchemeStorageConfig<Key>,
) {
  const nextKeys = Array.from(
    new Set((metricKeys ?? []).filter((item): item is Key => config.isMetricKey(item))),
  )

  return nextKeys.length > 0 ? nextKeys : [...config.defaultMetricKeys]
}

function sanitizeCustomSchemes<Key extends string>(
  schemes:
    | MetricScheme<Key>[]
    | LegacyOverviewMetricSchemeV1[]
    | LegacyOverviewMetricSchemeV2[]
    | null
    | undefined,
  config: MetricSchemeStorageConfig<Key>,
) {
  const result: MetricScheme<Key>[] = []
  const seenIds = new Set<string>()

  for (const scheme of schemes ?? []) {
    if (!scheme?.id || scheme.id === config.defaultSchemeId || seenIds.has(scheme.id)) {
      continue
    }

    seenIds.add(scheme.id)
    const updatedAt = scheme.updatedAt || nowIsoString()
    const selectedMetrics = sanitizeSelectedMetrics(
      'selectedMetrics' in scheme ? scheme.selectedMetrics : scheme.metricKeys,
      config,
    )

    result.push({
      id: scheme.id,
      name: (scheme.name || '').trim() || '未命名方案',
      selectedMetrics,
      isDefault: false,
      source: 'custom',
      createdAt: 'createdAt' in scheme && scheme.createdAt ? scheme.createdAt : updatedAt,
      updatedAt,
    })
  }

  return result
}

function isValidPersistedSchemeId<Key extends string>(
  schemeId: string,
  customSchemes: MetricScheme<Key>[],
  config: MetricSchemeStorageConfig<Key>,
) {
  return schemeId === config.defaultSchemeId || customSchemes.some((item) => item.id === schemeId)
}

export function buildDefaultMetricSchemeStorage<Key extends string>(
  config: MetricSchemeStorageConfig<Key>,
): MetricSchemeStorage<Key> {
  return {
    version: 3,
    activeSchemeId: config.defaultSchemeId,
    customSchemes: [],
  }
}

export function buildDefaultOverviewMetricSchemeStorage(): OverviewMetricSchemeStorage {
  return buildDefaultMetricSchemeStorage(OVERVIEW_METRIC_SCHEME_STORAGE_CONFIG)
}

function migrateLegacyStorage<Key extends string>(
  parsed: LegacyOverviewMetricSchemeStorageV1 | LegacyOverviewMetricSchemeStorageV2,
  config: MetricSchemeStorageConfig<Key>,
) {
  let legacyCustomSchemes: LegacyOverviewMetricSchemeV1[] | LegacyOverviewMetricSchemeV2[] | null | undefined
  if (parsed && 'customSchemes' in parsed) {
    legacyCustomSchemes = parsed.customSchemes
  } else {
    legacyCustomSchemes = (parsed as LegacyOverviewMetricSchemeStorageV1)?.schemes
  }

  const customSchemes = sanitizeCustomSchemes(legacyCustomSchemes, config)
  const activeSchemeId = isValidPersistedSchemeId(
    parsed?.activeSchemeId ?? config.defaultSchemeId,
    customSchemes,
    config,
  )
    ? parsed?.activeSchemeId ?? config.defaultSchemeId
    : config.defaultSchemeId

  return {
    version: 3 as const,
    activeSchemeId,
    customSchemes,
  }
}

export function readMetricSchemeStorage<Key extends string>(
  config: MetricSchemeStorageConfig<Key>,
): MetricSchemeStorage<Key> {
  if (typeof window === 'undefined') {
    return buildDefaultMetricSchemeStorage(config)
  }

  try {
    const rawValue = [
      config.storageKey,
      ...(config.legacyStorageKeys ?? []),
    ].map((storageKey) => window.localStorage.getItem(storageKey))
      .find((value): value is string => Boolean(value))
    if (!rawValue) {
      return buildDefaultMetricSchemeStorage(config)
    }

    const parsed = JSON.parse(rawValue) as Partial<MetricSchemeStorage<Key>>
      | LegacyOverviewMetricSchemeStorageV1
      | LegacyOverviewMetricSchemeStorageV2

    if (parsed && 'customSchemes' in parsed && parsed.version === 3) {
      const customSchemes = sanitizeCustomSchemes(parsed.customSchemes, config)
      return {
        version: 3,
        activeSchemeId: isValidPersistedSchemeId(
          parsed.activeSchemeId ?? config.defaultSchemeId,
          customSchemes,
          config,
        )
          ? parsed.activeSchemeId ?? config.defaultSchemeId
          : config.defaultSchemeId,
        customSchemes,
      }
    }

    return migrateLegacyStorage(
      parsed as LegacyOverviewMetricSchemeStorageV1 | LegacyOverviewMetricSchemeStorageV2,
      config,
    )
  } catch {
    return buildDefaultMetricSchemeStorage(config)
  }
}

export function readOverviewMetricSchemeStorage(): OverviewMetricSchemeStorage {
  return readMetricSchemeStorage(OVERVIEW_METRIC_SCHEME_STORAGE_CONFIG)
}

export function writeMetricSchemeStorage<Key extends string>(
  storage: MetricSchemeStorage<Key>,
  config: MetricSchemeStorageConfig<Key>,
) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(
    config.storageKey,
    JSON.stringify({
      version: 3,
      activeSchemeId: isValidPersistedSchemeId(storage.activeSchemeId, storage.customSchemes, config)
        ? storage.activeSchemeId
        : config.defaultSchemeId,
      customSchemes: sanitizeCustomSchemes(storage.customSchemes, config),
      defaultScheme: config.defaultScheme,
    }),
  )
}

export function writeOverviewMetricSchemeStorage(storage: OverviewMetricSchemeStorage) {
  writeMetricSchemeStorage(storage, OVERVIEW_METRIC_SCHEME_STORAGE_CONFIG)
}

export function createOverviewMetricSchemeId() {
  return `scheme-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

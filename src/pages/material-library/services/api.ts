import { emptyMetricSnapshot } from '../utils/format'
import { applyApiRequestDefaults, buildApiUrl } from '../../../shared/api/runtime'
import type {
  MaterialClassificationPayload,
  MaterialLibraryFilterOptions,
  MaterialLibraryFilters,
  MaterialLibraryMetricKey,
  MaterialLibraryMetricSnapshot,
  MaterialLibraryModuleNode,
  MaterialLibraryMonthMetrics,
  MaterialLibraryResponse,
  MaterialLibraryTypeNode,
  MaterialLibraryVideoNode,
  MaterialLibraryWindow,
} from '../types'

interface ApiEnvelope<T> {
  code: number
  message: string
  data: T | null
  errorCode?: string
  details?: Record<string, unknown> | null
}

export class MaterialLibraryRequestError extends Error {
  errorCode?: string
  details?: Record<string, unknown> | null

  constructor(
    message: string,
    options: {
      errorCode?: string
      details?: Record<string, unknown> | null
    } = {},
  ) {
    super(message)
    this.name = 'MaterialLibraryRequestError'
    this.errorCode = options.errorCode
    this.details = options.details
  }
}

const MATERIAL_LIBRARY_METRIC_KEYS = Object.keys(emptyMetricSnapshot()) as MaterialLibraryMetricKey[]

function buildUrl(path: string, params?: Record<string, string | undefined>) {
  return buildApiUrl(path, params)
}

function normalizeMetricSnapshot(value: Record<string, unknown> | null | undefined): MaterialLibraryMetricSnapshot {
  const snapshot = emptyMetricSnapshot()
  MATERIAL_LIBRARY_METRIC_KEYS.forEach((metricKey) => {
    const rawValue = value?.[metricKey]
    if (rawValue === null || rawValue === undefined || rawValue === '') {
      snapshot[metricKey] = null
      return
    }

    const numericValue = Number(rawValue)
    snapshot[metricKey] = Number.isFinite(numericValue) ? numericValue : null
  })
  return snapshot
}

function normalizeMonthMetrics(
  value: Array<{ month?: string; metrics?: Record<string, unknown> }> | null | undefined,
): MaterialLibraryMonthMetrics[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value.map((item) => ({
    month: item.month ?? '',
    metrics: normalizeMetricSnapshot(item.metrics),
  }))
}

function normalizeVideoNode(value: Record<string, unknown>): MaterialLibraryVideoNode {
  return {
    nodeType: 'video',
    key: String(value.key ?? ''),
    canonicalMaterialName: String(value.canonicalMaterialName ?? ''),
    primaryMaterialName: String(value.primaryMaterialName ?? value.canonicalMaterialName ?? ''),
    moduleName: String(value.moduleName ?? ''),
    rawTypeName: String(value.rawTypeName ?? ''),
    firstOnlineDate: typeof value.firstOnlineDate === 'string' ? value.firstOnlineDate : null,
    lastOnlineDate: typeof value.lastOnlineDate === 'string' ? value.lastOnlineDate : null,
    actualOnlineDays: Number(value.actualOnlineDays ?? 0),
    historicalPlanCount: Number(value.historicalPlanCount ?? 0),
    materialIdCount: Number(value.materialIdCount ?? 0),
    editorName: String(value.editorName ?? ''),
    copywriterName: String(value.copywriterName ?? ''),
    manualType: String(value.manualType ?? ''),
    remark: String(value.remark ?? ''),
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : null,
    isUnclassified: Boolean(value.isUnclassified),
    summary: normalizeMetricSnapshot(value.summary as Record<string, unknown> | undefined),
    monthlyMetrics: normalizeMonthMetrics(
      value.monthlyMetrics as Array<{ month?: string; metrics?: Record<string, unknown> }> | undefined,
    ),
  }
}

function normalizeTypeNode(value: Record<string, unknown>): MaterialLibraryTypeNode {
  const videos = Array.isArray(value.videos)
    ? value.videos.map((item) => normalizeVideoNode(item as Record<string, unknown>))
    : []

  return {
    nodeType: 'type',
    key: String(value.key ?? ''),
    typeName: String(value.typeName ?? ''),
    isUnclassified: Boolean(value.isUnclassified),
    videoCount: Number(value.videoCount ?? videos.length),
    summary: normalizeMetricSnapshot(value.summary as Record<string, unknown> | undefined),
    monthlyMetrics: normalizeMonthMetrics(
      value.monthlyMetrics as Array<{ month?: string; metrics?: Record<string, unknown> }> | undefined,
    ),
    videos,
  }
}

function normalizeModuleNode(value: Record<string, unknown>): MaterialLibraryModuleNode {
  const types = Array.isArray(value.types)
    ? value.types.map((item) => normalizeTypeNode(item as Record<string, unknown>))
    : []

  return {
    nodeType: 'module',
    key: String(value.key ?? ''),
    moduleName: String(value.moduleName ?? ''),
    typeCount: Number(value.typeCount ?? types.length),
    videoCount: Number(value.videoCount ?? 0),
    unclassifiedVideoCount: Number(value.unclassifiedVideoCount ?? 0),
    summary: normalizeMetricSnapshot(value.summary as Record<string, unknown> | undefined),
    monthlyMetrics: normalizeMonthMetrics(
      value.monthlyMetrics as Array<{ month?: string; metrics?: Record<string, unknown> }> | undefined,
    ),
    types,
  }
}

function normalizeWindow(value: Record<string, unknown> | null | undefined): MaterialLibraryWindow {
  return {
    availableStartMonth: typeof value?.availableStartMonth === 'string' ? value.availableStartMonth : null,
    availableEndMonth: typeof value?.availableEndMonth === 'string' ? value.availableEndMonth : null,
    startMonth: String(value?.startMonth ?? ''),
    endMonth: String(value?.endMonth ?? ''),
    months: Array.isArray(value?.months)
      ? value.months.map((item) => String(item))
      : [],
  }
}

function normalizeFilterOptions(value: Record<string, unknown> | null | undefined): MaterialLibraryFilterOptions {
  return {
    categoryOptions: Array.isArray(value?.categoryOptions)
      ? value.categoryOptions.map((item) => ({
        value: String((item as Record<string, unknown>).value ?? ''),
        label: String((item as Record<string, unknown>).label ?? ''),
      }))
      : [],
    moduleOptions: Array.isArray(value?.moduleOptions)
      ? value.moduleOptions.map((item) => ({
        value: String((item as Record<string, unknown>).value ?? ''),
        label: String((item as Record<string, unknown>).label ?? ''),
      }))
      : [],
    typeOptions: Array.isArray(value?.typeOptions)
      ? value.typeOptions.map((item) => ({
        value: String((item as Record<string, unknown>).value ?? ''),
        label: String((item as Record<string, unknown>).label ?? ''),
      }))
      : [],
    contentOptions: Array.isArray(value?.contentOptions)
      ? value.contentOptions.map((item) => ({
        value: String((item as Record<string, unknown>).value ?? ''),
        label: String((item as Record<string, unknown>).label ?? ''),
      }))
      : [],
    editorOptions: Array.isArray(value?.editorOptions)
      ? value.editorOptions.map((item) => ({
        value: String((item as Record<string, unknown>).value ?? ''),
        label: String((item as Record<string, unknown>).label ?? ''),
      }))
      : [],
  }
}

function buildUserErrorMessage(
  payload: ApiEnvelope<unknown> | null,
  responseStatus: number,
) {
  if (payload?.errorCode === 'MATERIAL_LIBRARY_TABLES_MISSING') {
    const missingTables = payload.details?.missingTables
    if (Array.isArray(missingTables) && missingTables.length > 0) {
      return `素材类型分析依赖表缺失：${missingTables.join('、')}`
    }
  }

  if (payload?.errorCode === 'MATERIAL_LIBRARY_SQL_QUERY_FAILED') {
    return '素材类型分析数据查询失败，请检查读模型是否已构建。'
  }

  if (payload?.errorCode === 'DATABASE_URL_NOT_CONFIGURED') {
    return '当前服务未配置数据源，无法加载素材类型分析数据。'
  }

  if (payload?.message) {
    return payload.message
  }

  return responseStatus >= 500
    ? '素材类型分析数据加载失败，请稍后重试。'
    : '素材类型分析请求失败。'
}

async function requestApi<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null

  if (!response.ok || !payload || payload.code !== 0 || payload.data === null) {
    throw new MaterialLibraryRequestError(
      buildUserErrorMessage(payload as ApiEnvelope<unknown> | null, response.status),
      {
        errorCode: payload?.errorCode,
        details: payload?.details,
      },
    )
  }

  return payload.data
}

export async function fetchMaterialLibraryMaterials(
  filters: Pick<
    MaterialLibraryFilters,
    | 'startMonth'
    | 'endMonth'
    | 'publishMonth'
    | 'selectedModule'
    | 'selectedType'
    | 'selectedContent'
    | 'selectedEditor'
  >,
): Promise<MaterialLibraryResponse> {
  const payload = await requestApi<Record<string, unknown>>(
    buildUrl('/api/material-library/materials', {
      startMonth: filters.startMonth || undefined,
      endMonth: filters.endMonth || undefined,
      selectedModule: filters.selectedModule,
      selectedType: filters.selectedType,
      selectedContent: filters.selectedContent || undefined,
      selectedEditor: filters.selectedEditor || undefined,
    }),
  )
  const overview = payload.overview as Record<string, unknown> | undefined

  return {
    window: normalizeWindow(payload.window as Record<string, unknown> | undefined),
    filterOptions: normalizeFilterOptions(payload.filterOptions as Record<string, unknown> | undefined),
    overview: {
      moduleCount: Number(overview?.moduleCount ?? 0),
      typeCount: Number(overview?.typeCount ?? 0),
      videoCount: Number(overview?.videoCount ?? 0),
      unclassifiedVideoCount: Number(overview?.unclassifiedVideoCount ?? 0),
      summary: normalizeMetricSnapshot(
        overview?.summary as Record<string, unknown> | undefined,
      ),
      monthlyMetrics: normalizeMonthMetrics(
        overview?.monthlyMetrics as Array<{ month?: string; metrics?: Record<string, unknown> }> | undefined,
      ),
    },
    modules: Array.isArray(payload.modules)
      ? payload.modules.map((item) => normalizeModuleNode(item as Record<string, unknown>))
      : [],
  }
}

export function upsertMaterialLibraryClassification(payload: MaterialClassificationPayload) {
  return requestApi<{ saved: boolean }>(
    buildUrl('/api/material-library/classification/upsert'),
    applyApiRequestDefaults(
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { admin: true, json: true },
    ),
  )
}

export function batchUpsertMaterialLibraryClassification(items: MaterialClassificationPayload[]) {
  return requestApi<{ count: number }>(
    buildUrl('/api/material-library/classification/batch-upsert'),
    applyApiRequestDefaults(
      {
        method: 'POST',
        body: JSON.stringify({ items }),
      },
      { admin: true, json: true },
    ),
  )
}

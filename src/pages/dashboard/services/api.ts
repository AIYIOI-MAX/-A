import {
  dashboardGetMockDetailData,
  dashboardGetMockSummaryData,
} from '../data/mock'
import type {
  DashboardComparePeriodState,
  DashboardDateRange,
  DashboardDetailPayload,
  DashboardDetailRowGroup,
  DashboardDetailTypeBlock,
  DashboardMetaPayload,
  DashboardMetricKey,
  DashboardMetricValueSet,
  DashboardPeriodPayload,
  DashboardSummaryCardData,
  DashboardSummaryPayload,
  DashboardTypeBlockPayload,
  DashboardTypeOption,
} from '../types'

const DASHBOARD_API_BASE_URL =
  import.meta.env.VITE_DASHBOARD_API_BASE_URL ?? 'http://127.0.0.1:8000'
const DASHBOARD_ALLOW_MOCK_FALLBACK =
  import.meta.env.VITE_DASHBOARD_ENABLE_MOCK === 'true'

interface DashboardApiEnvelope<T> {
  code: number
  message: string
  data: T
}

interface DashboardBaseQueryParams {
  selectedType: string
  selectedModule: string
  dateRange: DashboardDateRange
  comparePeriod: DashboardComparePeriodState
  metrics: DashboardMetricKey[]
}

interface FetchDashboardSummaryParams extends DashboardBaseQueryParams {
  typeOptions: DashboardTypeOption[]
}

interface FetchDashboardDetailParams extends DashboardBaseQueryParams {
  typeOptions: DashboardTypeOption[]
}

interface DashboardMetaResult {
  payload: DashboardMetaPayload
}

interface DashboardSummaryResult {
  cards: DashboardSummaryCardData[]
  payload: DashboardSummaryPayload
}

interface DashboardDetailResult {
  blocks: DashboardDetailTypeBlock[]
  payload: DashboardDetailPayload
}

function dashboardBuildUrl(path: string, params: Record<string, string | undefined>) {
  const url = new URL(path, DASHBOARD_API_BASE_URL)

  Object.entries(params).forEach(([key, value]) => {
    if (value) {
      url.searchParams.set(key, value)
    }
  })

  return url.toString()
}

function dashboardBuildCompareParams(comparePeriod: DashboardComparePeriodState) {
  if (comparePeriod.mode === 'month') {
    return {
      compareMode: 'month',
      compareMonth: comparePeriod.monthValue || undefined,
      compareStartDate: undefined,
      compareEndDate: undefined,
    }
  }

  if (comparePeriod.mode === 'custom') {
    return {
      compareMode: 'custom',
      compareMonth: undefined,
      compareStartDate: comparePeriod.customStartDate || undefined,
      compareEndDate: comparePeriod.customEndDate || undefined,
    }
  }

  return {
    compareMode: 'previous_period',
    compareMonth: undefined,
    compareStartDate: undefined,
    compareEndDate: undefined,
  }
}

function dashboardCreateEmptyMetricValueSet(
  metricKeys: DashboardMetricKey[],
): DashboardMetricValueSet {
  return metricKeys.reduce<DashboardMetricValueSet>((acc, key) => {
    acc[key] = 0
    return acc
  }, {})
}

function dashboardCreateEmptyRowGroup(
  metricKeys: DashboardMetricKey[],
): DashboardDetailRowGroup {
  return {
    current: dashboardCreateEmptyMetricValueSet(metricKeys),
    compare: dashboardCreateEmptyMetricValueSet(metricKeys),
    diff: dashboardCreateEmptyMetricValueSet(metricKeys),
    diffRate: dashboardCreateEmptyMetricValueSet(metricKeys),
  }
}

function dashboardMapSummaryCards(
  payload: DashboardSummaryPayload,
  selectedMetrics: DashboardMetricKey[],
): DashboardSummaryCardData[] {
  return payload.summaryCards
    .filter((item) => selectedMetrics.includes(item.metricKey))
    .map((item) => ({
      metricKey: item.metricKey,
      current: Number(item.value ?? 0),
      compare: Number(item.compareValue ?? 0),
      diff: Number(item.diffValue ?? 0),
      diffRate: Number(item.diffRate ?? 0),
    }))
}

function dashboardGetPeriodMetrics(
  periods: DashboardPeriodPayload[],
  periodKey: DashboardPeriodPayload['periodKey'],
) {
  return periods.find((item) => item.periodKey === periodKey)?.metrics ?? {}
}

function dashboardBuildRowGroupFromPeriods(
  periods: DashboardPeriodPayload[],
  selectedMetrics: DashboardMetricKey[],
): DashboardDetailRowGroup {
  const currentMetrics = dashboardGetPeriodMetrics(periods, 'current')
  const compareMetrics = dashboardGetPeriodMetrics(periods, 'compare')
  const diffMetrics = dashboardGetPeriodMetrics(periods, 'diff')
  const diffRateMetrics = dashboardGetPeriodMetrics(periods, 'diffRate')
  const rowGroup = dashboardCreateEmptyRowGroup(selectedMetrics)

  selectedMetrics.forEach((metricKey) => {
    rowGroup.current[metricKey] = Number(currentMetrics[metricKey] ?? 0)
    rowGroup.compare[metricKey] = Number(compareMetrics[metricKey] ?? 0)
    rowGroup.diff[metricKey] = Number(diffMetrics[metricKey] ?? 0)
    rowGroup.diffRate[metricKey] = Number(diffRateMetrics[metricKey] ?? 0)
  })

  return rowGroup
}

function dashboardMapTypeBlock(
  block: DashboardTypeBlockPayload,
  selectedMetrics: DashboardMetricKey[],
): DashboardDetailTypeBlock {
  return {
    typeKey: block.typeKey ?? '',
    typeName: block.typeLabel ?? '',
    summary: dashboardBuildRowGroupFromPeriods(block.summaryPeriods ?? [], selectedMetrics),
    modules: Array.isArray(block.rows)
      ? block.rows.map((row) => ({
          moduleKey: row.moduleKey ?? '',
          moduleName: row.moduleLabel ?? '',
          data: dashboardBuildRowGroupFromPeriods(row.periods ?? [], selectedMetrics),
        }))
      : [],
  }
}

async function dashboardRequest<T>(path: string, params: Record<string, string | undefined>) {
  const response = await fetch(dashboardBuildUrl(path, params))
  let payload: DashboardApiEnvelope<T> | { message?: string } | null = null

  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const message =
      (payload && 'message' in payload && payload.message) ||
      `request failed: ${response.status}`
    throw new Error(message)
  }

  if (!payload || !('data' in payload)) {
    throw new Error('invalid dashboard response payload')
  }

  return payload.data
}

export async function fetchDashboardMeta(
  dateRange: DashboardDateRange,
): Promise<DashboardMetaResult> {
  const payload = await dashboardRequest<DashboardMetaPayload>('/api/dashboard/meta', {
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  })

  return { payload }
}

export async function fetchDashboardSummary(
  params: FetchDashboardSummaryParams,
): Promise<DashboardSummaryResult> {
  const compareParams = dashboardBuildCompareParams(params.comparePeriod)

  try {
    const payload = await dashboardRequest<DashboardSummaryPayload>(
      '/api/dashboard/summary',
      {
        startDate: params.dateRange.startDate,
        endDate: params.dateRange.endDate,
        selectedType: params.selectedType,
        selectedModule: params.selectedModule,
        metrics: params.metrics.join(','),
        ...compareParams,
      },
    )

    return {
      cards: dashboardMapSummaryCards(payload, params.metrics),
      payload,
    }
  } catch (error) {
    if (!DASHBOARD_ALLOW_MOCK_FALLBACK) {
      throw error
    }

    const mockCards = dashboardGetMockSummaryData(
      params.metrics,
      params.selectedType,
      params.selectedModule,
      params.typeOptions,
    )

    return {
      cards: mockCards,
      payload: {
        selectedDate: {
          startDate: params.dateRange.startDate,
          endDate: params.dateRange.endDate,
        },
        compareDate: {
          startDate: params.dateRange.startDate,
          endDate: params.dateRange.endDate,
        },
        selectedType: params.selectedType,
        selectedModule: params.selectedModule,
        summaryCards: mockCards.map((card) => ({
          metricKey: card.metricKey,
          value: card.current,
          compareValue: card.compare,
          diffValue: card.diff,
          diffRate: card.diffRate,
        })),
        apiMode: 'mock',
        dbCheck: {
          status: 'partial',
          requiredTargetTables: 9,
          availableTargetTables: 0,
          existingTables: [],
        },
      },
    }
  }
}

export async function fetchDashboardDetail(
  params: FetchDashboardDetailParams,
): Promise<DashboardDetailResult> {
  const compareParams = dashboardBuildCompareParams(params.comparePeriod)

  try {
    const payload = await dashboardRequest<DashboardDetailPayload>(
      '/api/dashboard/detail',
      {
        startDate: params.dateRange.startDate,
        endDate: params.dateRange.endDate,
        selectedType: params.selectedType,
        selectedModule: params.selectedModule,
        metrics: params.metrics.join(','),
        ...compareParams,
      },
    )

    return {
      blocks: Array.isArray(payload.typeBlocks)
        ? payload.typeBlocks.map((block) => dashboardMapTypeBlock(block, params.metrics))
        : [],
      payload,
    }
  } catch (error) {
    if (!DASHBOARD_ALLOW_MOCK_FALLBACK) {
      throw error
    }

    const mockBlocks = dashboardGetMockDetailData(params.typeOptions)

    return {
      blocks: mockBlocks,
      payload: {
        selectedDate: {
          startDate: params.dateRange.startDate,
          endDate: params.dateRange.endDate,
        },
        compareDate: {
          startDate: params.dateRange.startDate,
          endDate: params.dateRange.endDate,
        },
        selectedType: params.selectedType,
        selectedModule: params.selectedModule,
        typeBlocks: [],
        apiMode: 'mock',
        dbCheck: {
          status: 'partial',
          requiredTargetTables: 9,
          availableTargetTables: 0,
          existingTables: [],
        },
      },
    }
  }
}

export { DASHBOARD_ALLOW_MOCK_FALLBACK, DASHBOARD_API_BASE_URL }

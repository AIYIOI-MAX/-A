import { useEffect, useMemo, useState, type MouseEvent, type PointerEvent } from 'react'
import DateRangePicker from '../../../shared/date/DateRangePicker'
import OverviewMetricSelector from './OverviewMetricSelector'
import OverviewStatusBadge, {
  getStatusTone,
  getTagTone,
} from './OverviewStatusBadge'
import { useOverviewMetricSchemes } from '../hooks/useOverviewMetricSchemes'
import { fetchOverviewMaterialPlanDetail } from '../services/materialService'
import type {
  OverviewDeliveryMonitoringMetricKey,
  OverviewDeliveryMonitoringPlanDetail,
  OverviewDeliveryMonitoringTrendPoint,
  OverviewFilters,
  OverviewHistoricalMetricValue,
  OverviewHistoricalSummary,
  OverviewMaterialDetail,
  OverviewMaterialRecord,
} from '../types'
import {
  formatCurrency,
  formatDate,
  formatInteger,
  formatPercent,
  formatRatio,
  formatScore,
  formatText,
  formatTotalScore,
} from '../utils/format'
import type { MetricSchemeStorageConfig } from '../utils/metricSchemeStorage'

type HistoricalValueType = 'count' | 'currency' | 'percent' | 'ratio' | 'date' | 'text'

type HistoricalFieldConfig = {
  key: string
  label: string
  type: HistoricalValueType
  summaryKey?: keyof OverviewHistoricalSummary
  getValue?: (material: OverviewMaterialDetail) => OverviewHistoricalMetricValue | string | null
  percentDigits?: number
}

type HistoricalChainModuleConfig = {
  key: string
  title: string
  primary: HistoricalFieldConfig
  auxiliary: HistoricalFieldConfig[]
}

type DeliveryMonitoringMetricOption = {
  key: OverviewDeliveryMonitoringMetricKey
  label: string
  type: HistoricalValueType
  color: string
}

type DeliveryMonitoringCardMetricKey =
  | 'spend'
  | 'impressions'
  | 'cpm'
  | 'clicks'
  | 'ctr'
  | 'conversionRate'
  | 'clickCost'
  | 'threeSecondRate'
  | 'completePlayRate'
  | 'messageEntry'
  | 'entryRate'
  | 'costPerEntry'
  | 'messageOpen'
  | 'openRate'
  | 'costPerOpen'
  | 'messageLead'
  | 'leadRate'
  | 'costPerMessageLead'
  | 'totalLead'
  | 'costPerLead'
  | 'newLead'
  | 'validLead'
  | 'validRate'
  | 'costPerValidLead'
  | 'duplicateLead'
  | 'duplicateRate'
  | 'invalidLead'
  | 'invalidRate'
  | 'profileCreate'
  | 'profileRate'
  | 'profileCost'
  | 'addV'
  | 'addVRate'
  | 'costPerAddV'

type DeliveryMonitoringCardMetricConfig = HistoricalFieldConfig & {
  key: DeliveryMonitoringCardMetricKey
  group: string
  chartMetricKey?: OverviewDeliveryMonitoringMetricKey
}

type DeliveryMonitoringPeriodValue = number | 'custom'

type DeliveryMonitoringNumericKey = Exclude<keyof OverviewDeliveryMonitoringTrendPoint, 'date'>

type DeliveryMonitoringHoverState = {
  index: number
  xPercent: number
}

type DeliveryMonitoringChartPointerEvent = {
  clientX: number
  currentTarget: SVGSVGElement
}

type DeliveryMonitoringUiState = {
  materialKey: string
  period: DeliveryMonitoringPeriodValue
  customStartDate: string
  customEndDate: string
  chartMetricKeys: OverviewDeliveryMonitoringMetricKey[]
  chartMetricNotice: string | null
}

const DELIVERY_MONITORING_CHART_WIDTH = 760
const DELIVERY_MONITORING_CHART_HEIGHT = 320

const DELIVERY_MONITORING_PERIOD_OPTIONS = [
  { value: 3, label: '近 3 天' },
  { value: 7, label: '近 7 天' },
  { value: 15, label: '近 15 天' },
  { value: 30, label: '近 30 天' },
] as const

const DELIVERY_MONITORING_METRIC_OPTIONS: DeliveryMonitoringMetricOption[] = [
  { key: 'spend', label: '花费', type: 'currency', color: '#e60023' },
  { key: 'impressions', label: '曝光', type: 'count', color: '#103c25' },
  { key: 'cpm', label: '千曝成本', type: 'currency', color: '#6845ab' },
  { key: 'clicks', label: '点击', type: 'count', color: '#62625b' },
  { key: 'ctr', label: '点击率', type: 'percent', color: '#7e238b' },
  { key: 'conversionRate', label: '转化率', type: 'percent', color: '#9e0a0a' },
  { key: 'clickCost', label: '点击成本', type: 'currency', color: '#33332e' },
  { key: 'threeSecondRate', label: '3秒停留率', type: 'percent', color: '#435ee5' },
  { key: 'completePlayRate', label: '完播率', type: 'percent', color: '#617bff' },
  { key: 'messageEntry', label: '私信进线', type: 'count', color: '#103c25' },
  { key: 'entryRate', label: '进线率', type: 'percent', color: '#0b2819' },
  { key: 'costPerEntry', label: '进线成本', type: 'currency', color: '#33332e' },
  { key: 'messageOpen', label: '私信开口', type: 'count', color: '#62625b' },
  { key: 'openRate', label: '开口率', type: 'percent', color: '#91918c' },
  { key: 'costPerOpen', label: '开口成本', type: 'currency', color: '#33332e' },
  { key: 'messageLead', label: '私信留资', type: 'count', color: '#103c25' },
  { key: 'leadRate', label: '留资率', type: 'percent', color: '#0b2819' },
  { key: 'costPerMessageLead', label: '留资成本', type: 'currency', color: '#33332e' },
  { key: 'totalLead', label: '总线索', type: 'count', color: '#62625b' },
  { key: 'costPerLead', label: '线索成本', type: 'currency', color: '#33332e' },
  { key: 'newLead', label: '新客线索', type: 'count', color: '#103c25' },
  { key: 'validLead', label: '有效线索', type: 'count', color: '#435ee5' },
  { key: 'validRate', label: '有效率', type: 'percent', color: '#6845ab' },
  { key: 'costPerValidLead', label: '有效成本', type: 'currency', color: '#33332e' },
  { key: 'duplicateLead', label: '线索重单', type: 'count', color: '#91918c' },
  { key: 'duplicateRate', label: '重单率', type: 'percent', color: '#62625b' },
  { key: 'invalidLead', label: '无效线索', type: 'count', color: '#9e0a0a' },
  { key: 'invalidRate', label: '无效率', type: 'percent', color: '#e60023' },
  { key: 'profileCreate', label: '建档数量', type: 'count', color: '#103c25' },
  { key: 'profileRate', label: '建档率', type: 'percent', color: '#0b2819' },
  { key: 'profileCost', label: '建档成本', type: 'currency', color: '#33332e' },
  { key: 'addV', label: '加微数量', type: 'count', color: '#435ee5' },
  { key: 'addVRate', label: '加V率', type: 'percent', color: '#6845ab' },
  { key: 'costPerAddV', label: '加V成本', type: 'currency', color: '#33332e' },
]

const DELIVERY_MONITORING_CARD_GROUP_ORDER = [
  '前端投放',
  '视频吸引',
  '私信承接',
  '线索质量',
  '建档加微',
  '成本效率',
] as const

const DELIVERY_MONITORING_CARD_METRICS: DeliveryMonitoringCardMetricConfig[] = [
  { key: 'spend', label: '花费', group: '前端投放', type: 'currency', summaryKey: 'spend', chartMetricKey: 'spend' },
  { key: 'impressions', label: '曝光', group: '前端投放', type: 'count', summaryKey: 'impressions', chartMetricKey: 'impressions' },
  { key: 'cpm', label: '千曝成本', group: '前端投放', type: 'currency', summaryKey: 'cpm', chartMetricKey: 'cpm' },
  { key: 'clicks', label: '点击', group: '前端投放', type: 'count', summaryKey: 'clicks', chartMetricKey: 'clicks' },
  { key: 'ctr', label: '点击率', group: '前端投放', type: 'percent', summaryKey: 'ctr', chartMetricKey: 'ctr' },
  { key: 'conversionRate', label: '转化率', group: '前端投放', type: 'percent', summaryKey: 'conversionRate', chartMetricKey: 'conversionRate' },
  { key: 'clickCost', label: '点击成本', group: '前端投放', type: 'currency', summaryKey: 'clickCost', chartMetricKey: 'clickCost' },
  { key: 'threeSecondRate', label: '3秒停留率', group: '视频吸引', type: 'percent', summaryKey: 'threeSecondRate', chartMetricKey: 'threeSecondRate' },
  { key: 'completePlayRate', label: '完播率', group: '视频吸引', type: 'percent', summaryKey: 'completePlayRate', chartMetricKey: 'completePlayRate' },
  { key: 'messageEntry', label: '私信进线', group: '私信承接', type: 'count', summaryKey: 'messageEntry', chartMetricKey: 'messageEntry' },
  { key: 'entryRate', label: '进线率', group: '私信承接', type: 'percent', summaryKey: 'entryRate', chartMetricKey: 'entryRate' },
  { key: 'costPerEntry', label: '进线成本', group: '私信承接', type: 'currency', summaryKey: 'costPerEntry', chartMetricKey: 'costPerEntry' },
  { key: 'messageOpen', label: '私信开口', group: '私信承接', type: 'count', summaryKey: 'messageOpen', chartMetricKey: 'messageOpen' },
  { key: 'openRate', label: '开口率', group: '私信承接', type: 'percent', summaryKey: 'openRate', chartMetricKey: 'openRate' },
  { key: 'costPerOpen', label: '开口成本', group: '私信承接', type: 'currency', summaryKey: 'costPerOpen', chartMetricKey: 'costPerOpen' },
  { key: 'messageLead', label: '私信留资', group: '私信承接', type: 'count', summaryKey: 'messageLead', chartMetricKey: 'messageLead' },
  { key: 'leadRate', label: '留资率', group: '私信承接', type: 'percent', summaryKey: 'leadRate', chartMetricKey: 'leadRate' },
  {
    key: 'costPerMessageLead',
    label: '留资成本',
    group: '私信承接',
    type: 'currency',
    getValue: (material) => calculateHistoricalRatio(
      material.historicalSummary.spend,
      material.historicalSummary.messageLead,
    ),
    chartMetricKey: 'costPerMessageLead',
  },
  { key: 'totalLead', label: '总线索', group: '线索质量', type: 'count', summaryKey: 'totalLead', chartMetricKey: 'totalLead' },
  { key: 'costPerLead', label: '线索成本', group: '线索质量', type: 'currency', summaryKey: 'costPerLead', chartMetricKey: 'costPerLead' },
  { key: 'newLead', label: '新客线索', group: '线索质量', type: 'count', summaryKey: 'newLead', chartMetricKey: 'newLead' },
  { key: 'validLead', label: '有效线索', group: '线索质量', type: 'count', summaryKey: 'validLead', chartMetricKey: 'validLead' },
  { key: 'validRate', label: '有效率', group: '线索质量', type: 'percent', summaryKey: 'validRate', chartMetricKey: 'validRate' },
  { key: 'costPerValidLead', label: '有效成本', group: '线索质量', type: 'currency', summaryKey: 'costPerValidLead', chartMetricKey: 'costPerValidLead' },
  { key: 'duplicateLead', label: '线索重单', group: '线索质量', type: 'count', summaryKey: 'duplicateLead', chartMetricKey: 'duplicateLead' },
  { key: 'duplicateRate', label: '重单率', group: '线索质量', type: 'percent', summaryKey: 'duplicateRate', chartMetricKey: 'duplicateRate' },
  { key: 'invalidLead', label: '无效线索', group: '线索质量', type: 'count', summaryKey: 'invalidLead', chartMetricKey: 'invalidLead' },
  { key: 'invalidRate', label: '无效率', group: '线索质量', type: 'percent', summaryKey: 'invalidRate', chartMetricKey: 'invalidRate' },
  { key: 'profileCreate', label: '建档数量', group: '建档加微', type: 'count', summaryKey: 'profileCreate', chartMetricKey: 'profileCreate' },
  { key: 'profileRate', label: '建档率', group: '建档加微', type: 'percent', summaryKey: 'profileRate', chartMetricKey: 'profileRate' },
  { key: 'profileCost', label: '建档成本', group: '建档加微', type: 'currency', summaryKey: 'profileCost', chartMetricKey: 'profileCost' },
  { key: 'addV', label: '加微数量', group: '建档加微', type: 'count', summaryKey: 'addV', chartMetricKey: 'addV' },
  { key: 'addVRate', label: '加V率', group: '建档加微', type: 'percent', summaryKey: 'addVRate', chartMetricKey: 'addVRate' },
  { key: 'costPerAddV', label: '加V成本', group: '建档加微', type: 'currency', summaryKey: 'costPerAddV', chartMetricKey: 'costPerAddV' },
]

const DELIVERY_MONITORING_CARD_DEFAULT_METRICS: DeliveryMonitoringCardMetricKey[] = [
  'spend',
  'cpm',
  'threeSecondRate',
  'completePlayRate',
  'ctr',
  'entryRate',
  'openRate',
  'leadRate',
]

const DELIVERY_MONITORING_CARD_DEFAULT_SCHEME = {
  id: 'delivery-monitoring-default',
  name: '默认指标',
  selectedMetrics: DELIVERY_MONITORING_CARD_DEFAULT_METRICS,
  isDefault: true,
  source: 'recommended' as const,
  createdAt: 'system',
  updatedAt: 'system',
}

const DELIVERY_MONITORING_CARD_METRIC_KEY_SET = new Set(
  DELIVERY_MONITORING_CARD_METRICS.map((metric) => metric.key),
)

function isDeliveryMonitoringCardMetricKey(
  value: string,
): value is DeliveryMonitoringCardMetricKey {
  return DELIVERY_MONITORING_CARD_METRIC_KEY_SET.has(
    value as DeliveryMonitoringCardMetricKey,
  )
}

const DELIVERY_MONITORING_CARD_SCHEME_CONFIG: MetricSchemeStorageConfig<DeliveryMonitoringCardMetricKey> = {
  storageKey: 'dy.overview.delivery-monitoring.metric-schemes.v1',
  defaultSchemeId: DELIVERY_MONITORING_CARD_DEFAULT_SCHEME.id,
  defaultMetricKeys: DELIVERY_MONITORING_CARD_DEFAULT_METRICS,
  defaultScheme: DELIVERY_MONITORING_CARD_DEFAULT_SCHEME,
  isMetricKey: isDeliveryMonitoringCardMetricKey,
}

function createDefaultDeliveryMonitoringUiState(
  materialKey: string,
): DeliveryMonitoringUiState {
  return {
    materialKey,
    period: 'custom',
    customStartDate: '',
    customEndDate: '',
    chartMetricKeys: ['spend'],
    chartMetricNotice: null,
  }
}

const HISTORICAL_CHAIN_MODULES: HistoricalChainModuleConfig[] = [
  {
    key: 'spend',
    title: '花费',
    primary: { key: 'spend', label: '花费', type: 'currency', summaryKey: 'spend' },
    auxiliary: [
      {
        key: 'avgDailySpend',
        label: '日均消费',
        type: 'currency',
        getValue: (material) => calculateHistoricalRatio(
          material.historicalSummary.spend,
          material.historicalSummary.actualOnlineDays,
        ),
      },
      { key: 'cpm', label: '千曝成本', type: 'currency', summaryKey: 'cpm' },
    ],
  },
  {
    key: 'impressions',
    title: '曝光',
    primary: { key: 'impressions', label: '曝光', type: 'count', summaryKey: 'impressions' },
    auxiliary: [
      { key: 'threeSecondRate', label: '3秒停留率', type: 'percent', summaryKey: 'threeSecondRate' },
      { key: 'completePlayRate', label: '完播率', type: 'percent', summaryKey: 'completePlayRate' },
    ],
  },
  {
    key: 'clicks',
    title: '点击',
    primary: { key: 'clicks', label: '点击', type: 'count', summaryKey: 'clicks' },
    auxiliary: [
      { key: 'ctr', label: '点击率', type: 'percent', summaryKey: 'ctr' },
      { key: 'clickCost', label: '点击成本', type: 'currency', summaryKey: 'clickCost' },
    ],
  },
  {
    key: 'messageEntry',
    title: '私信进线',
    primary: { key: 'messageEntry', label: '私信进线', type: 'count', summaryKey: 'messageEntry' },
    auxiliary: [
      { key: 'entryRate', label: '进线率', type: 'percent', summaryKey: 'entryRate' },
      { key: 'costPerEntry', label: '进线成本', type: 'currency', summaryKey: 'costPerEntry' },
    ],
  },
  {
    key: 'messageOpen',
    title: '私信开口',
    primary: { key: 'messageOpen', label: '私信开口', type: 'count', summaryKey: 'messageOpen' },
    auxiliary: [
      { key: 'openRate', label: '开口率', type: 'percent', summaryKey: 'openRate' },
      { key: 'costPerOpen', label: '开口成本', type: 'currency', summaryKey: 'costPerOpen' },
    ],
  },
  {
    key: 'messageLead',
    title: '私信留资',
    primary: { key: 'messageLead', label: '私信留资', type: 'count', summaryKey: 'messageLead' },
    auxiliary: [
      {
        key: 'messageLeadRate',
        label: '留资率',
        type: 'percent',
        getValue: (material) => calculateHistoricalRatio(
          material.historicalSummary.messageLead,
          material.historicalSummary.messageOpen,
        ),
      },
      {
        key: 'costPerMessageLead',
        label: '留资成本',
        type: 'currency',
        getValue: (material) => calculateHistoricalRatio(
          material.historicalSummary.spend,
          material.historicalSummary.messageLead,
        ),
      },
    ],
  },
  {
    key: 'totalLead',
    title: '总线索',
    primary: { key: 'totalLead', label: '总线索', type: 'count', summaryKey: 'totalLead' },
    auxiliary: [
      { key: 'costPerLead', label: '线索成本', type: 'currency', summaryKey: 'costPerLead' },
    ],
  },
  {
    key: 'newLead',
    title: '新客线索',
    primary: { key: 'newLead', label: '新客线索', type: 'count', summaryKey: 'newLead' },
    auxiliary: [
      {
        key: 'newLeadRate',
        label: '新客率',
        type: 'percent',
        getValue: (material) => calculateHistoricalRatio(
          material.historicalSummary.newLead,
          material.historicalSummary.totalLead,
        ),
      },
      {
        key: 'costPerNewLead',
        label: '新客成本',
        type: 'currency',
        getValue: (material) => calculateHistoricalRatio(
          material.historicalSummary.spend,
          material.historicalSummary.newLead,
        ),
      },
    ],
  },
  {
    key: 'validLead',
    title: '有效线索',
    primary: { key: 'validLead', label: '有效线索', type: 'count', summaryKey: 'validLead' },
    auxiliary: [
      { key: 'validRate', label: '有效率', type: 'percent', summaryKey: 'validRate' },
      { key: 'costPerValidLead', label: '有效成本', type: 'currency', summaryKey: 'costPerValidLead' },
    ],
  },
  {
    key: 'duplicateLead',
    title: '线索重单',
    primary: { key: 'duplicateLead', label: '线索重单', type: 'count', summaryKey: 'duplicateLead' },
    auxiliary: [
      { key: 'duplicateRate', label: '重单率', type: 'percent', summaryKey: 'duplicateRate' },
    ],
  },
  {
    key: 'invalidLead',
    title: '无效线索',
    primary: { key: 'invalidLead', label: '无效线索', type: 'count', summaryKey: 'invalidLead' },
    auxiliary: [
      { key: 'invalidRate', label: '无效率', type: 'percent', summaryKey: 'invalidRate' },
    ],
  },
  {
    key: 'profileCreate',
    title: '建档数量',
    primary: { key: 'profileCreate', label: '建档数量', type: 'count', summaryKey: 'profileCreate' },
    auxiliary: [
      { key: 'profileRate', label: '建档率', type: 'percent', summaryKey: 'profileRate' },
      { key: 'profileCost', label: '建档成本', type: 'currency', summaryKey: 'profileCost' },
    ],
  },
  {
    key: 'addV',
    title: '加微数量',
    primary: { key: 'addV', label: '加微数量', type: 'count', summaryKey: 'addV' },
    auxiliary: [
      { key: 'addVRate', label: '加V率', type: 'percent', summaryKey: 'addVRate' },
      { key: 'costPerAddV', label: '加V成本', type: 'currency', summaryKey: 'costPerAddV' },
    ],
  },
  {
    key: 'firstVisit',
    title: '新客上门',
    primary: { key: 'firstVisit', label: '新客上门', type: 'count', summaryKey: 'firstVisit' },
    auxiliary: [
      { key: 'visitRate', label: '上门率', type: 'percent', summaryKey: 'visitRate' },
      {
        key: 'costPerNewCustomerVisit',
        label: '上门成本',
        type: 'currency',
        getValue: (material) => calculateHistoricalRatio(
          material.historicalSummary.spend,
          material.historicalSummary.firstVisit,
        ),
      },
    ],
  },
  {
    key: 'newCustomerDeal',
    title: '新客成交',
    primary: { key: 'totalDeal', label: '新客成交', type: 'count', summaryKey: 'totalDeal' },
    auxiliary: [
      { key: 'dealRate', label: '成交率', type: 'percent', summaryKey: 'dealRate' },
      { key: 'costPerDeal', label: '成交成本', type: 'currency', summaryKey: 'costPerDeal' },
    ],
  },
  {
    key: 'newRevenue',
    title: '新客业绩',
    primary: { key: 'newRevenue', label: '新客业绩', type: 'currency', summaryKey: 'newRevenue' },
    auxiliary: [
      {
        key: 'newCustomerDealUnitPrice',
        label: '成交客单',
        type: 'currency',
        getValue: (material) => calculateHistoricalRatio(
          material.historicalSummary.newRevenue,
          material.historicalSummary.totalDeal,
        ),
      },
      { key: 'roi', label: 'ROI', type: 'ratio', summaryKey: 'roi' },
    ],
  },
]

type OverviewDetailDrawerProps = {
  filters: Pick<
    OverviewFilters,
    'startDate' | 'endDate' | 'judgmentDate' | 'selectedType' | 'selectedModule'
  >
  materials: OverviewMaterialRecord[]
  totalRows: number
  currentPage: number
  pageCount: number
  pageSize: number
  selectedCanonicalMaterialName: string
  materialPreview: OverviewMaterialRecord | null
  material: OverviewMaterialDetail | null
  detailLoading: boolean
  detailErrorMessage: string | null
  onSelect: (canonicalMaterialName: string) => void
  onPageChange: (page: number) => void
  onRetry: () => void
  onClose: () => void
}

function getHistoricalNumber(
  value: OverviewHistoricalMetricValue | undefined,
) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function calculateHistoricalRatio(
  numerator: OverviewHistoricalMetricValue | undefined,
  denominator: OverviewHistoricalMetricValue | undefined,
) {
  const numeratorValue = getHistoricalNumber(numerator)
  const denominatorValue = getHistoricalNumber(denominator)

  if (numeratorValue === null || denominatorValue === null || denominatorValue <= 0) {
    return null
  }

  return numeratorValue / denominatorValue
}

function formatHistoricalValue(
  value: OverviewHistoricalMetricValue | string | null | undefined,
  type: HistoricalValueType,
  percentDigits = 1,
) {
  if (type === 'date') {
    return formatDate(typeof value === 'string' ? value : null)
  }

  if (type === 'text') {
    return formatText(typeof value === 'string' ? value : null)
  }

  const numericValue = getHistoricalNumber(
    typeof value === 'number' ? value : null,
  )
  if (numericValue === null) {
    return '--'
  }

  if (type === 'currency') {
    return formatCurrency(numericValue)
  }

  if (type === 'count') {
    return formatInteger(numericValue)
  }

  if (type === 'ratio') {
    return formatRatio(numericValue)
  }

  return formatPercent(numericValue, percentDigits)
}

function formatSignedPercentChange(
  value: OverviewHistoricalMetricValue | null | undefined,
) {
  const numericValue = getHistoricalNumber(value ?? null)
  if (numericValue === null) {
    return '--'
  }

  if (numericValue === 0) {
    return '0.0%'
  }

  const sign = numericValue > 0 ? '+' : '-'
  return `${sign}${formatPercent(Math.abs(numericValue), 1)}`
}

function formatSignedCurrencyChange(
  value: OverviewHistoricalMetricValue | null | undefined,
) {
  const numericValue = getHistoricalNumber(value ?? null)
  if (numericValue === null) {
    return '--'
  }

  if (numericValue === 0) {
    return '0'
  }

  const sign = numericValue > 0 ? '+' : '-'
  return `${sign}${formatCurrency(Math.abs(numericValue))}`
}

function getHistoricalFieldValue(
  material: OverviewMaterialDetail,
  field: HistoricalFieldConfig,
) {
  if (field.summaryKey) {
    return material.historicalSummary[field.summaryKey]
  }

  return field.getValue?.(material) ?? null
}

function getDeliveryMonitoringMetricOption(key: OverviewDeliveryMonitoringMetricKey) {
  return DELIVERY_MONITORING_METRIC_OPTIONS.find((item) => item.key === key)
}

function sumDeliveryMonitoringRows(
  rows: OverviewDeliveryMonitoringTrendPoint[],
  key: DeliveryMonitoringNumericKey,
) {
  let total = 0
  let hasValue = false

  rows.forEach((row) => {
    const value = getHistoricalNumber(row[key] as OverviewHistoricalMetricValue)
    if (value !== null) {
      total += value
      hasValue = true
    }
  })

  return hasValue ? total : null
}

function buildDeliveryMonitoringHistoricalSummary(
  rows: OverviewDeliveryMonitoringTrendPoint[],
): OverviewHistoricalSummary {
  const spend = sumDeliveryMonitoringRows(rows, 'spend')
  const impressions = sumDeliveryMonitoringRows(rows, 'impressions')
  const clicks = sumDeliveryMonitoringRows(rows, 'clicks')
  const fans = sumDeliveryMonitoringRows(rows, 'fans')
  const play3s = sumDeliveryMonitoringRows(rows, 'play3s')
  const play5s = sumDeliveryMonitoringRows(rows, 'play5s')
  const play50Percent = sumDeliveryMonitoringRows(rows, 'play50Percent')
  const completedPlay = sumDeliveryMonitoringRows(rows, 'completedPlay')
  const messageEntry = sumDeliveryMonitoringRows(rows, 'messageEntry')
  const messageOpen = sumDeliveryMonitoringRows(rows, 'messageOpen')
  const messageLead = sumDeliveryMonitoringRows(rows, 'messageLead')
  const formSubmit = sumDeliveryMonitoringRows(rows, 'formSubmit')
  const groupBuyingLead = sumDeliveryMonitoringRows(rows, 'groupBuyingLead')
  const phone400 = sumDeliveryMonitoringRows(rows, 'phone400')
  const orders = sumDeliveryMonitoringRows(rows, 'orders')
  const totalLead =
    (formSubmit ?? 0) + (groupBuyingLead ?? 0) + (messageLead ?? 0) + (phone400 ?? 0)
  const normalizedTotalLead = totalLead > 0 ? totalLead : sumDeliveryMonitoringRows(rows, 'totalLead')
  const newLead = sumDeliveryMonitoringRows(rows, 'newLead')
  const validLead = sumDeliveryMonitoringRows(rows, 'validLead')
  const duplicateLead = sumDeliveryMonitoringRows(rows, 'duplicateLead')
  const invalidLead = sumDeliveryMonitoringRows(rows, 'invalidLead')
  const profileCreate = sumDeliveryMonitoringRows(rows, 'profileCreate')
  const addV = sumDeliveryMonitoringRows(rows, 'addV')
  const firstVisit = sumDeliveryMonitoringRows(rows, 'firstVisit')
  const repeatVisit = sumDeliveryMonitoringRows(rows, 'repeatVisit')
  const totalVisit = (firstVisit ?? 0) + (repeatVisit ?? 0)
  const normalizedTotalVisit = totalVisit > 0 ? totalVisit : sumDeliveryMonitoringRows(rows, 'totalVisit')
  const firstDeal = sumDeliveryMonitoringRows(rows, 'firstDeal')
  const repeatDeal = sumDeliveryMonitoringRows(rows, 'repeatDeal')
  const totalDeal = (firstDeal ?? 0) + (repeatDeal ?? 0)
  const normalizedTotalDeal = totalDeal > 0 ? totalDeal : sumDeliveryMonitoringRows(rows, 'totalDeal')
  const firstRevenue = sumDeliveryMonitoringRows(rows, 'firstRevenue')
  const repeatRevenue = sumDeliveryMonitoringRows(rows, 'repeatRevenue')
  const totalRevenue = (firstRevenue ?? 0) + (repeatRevenue ?? 0)
  const normalizedTotalRevenue = totalRevenue > 0
    ? totalRevenue
    : sumDeliveryMonitoringRows(rows, 'totalRevenue')
  const newRevenue = sumDeliveryMonitoringRows(rows, 'newRevenue')
  const selectedDayCount = rows.length || null
  const spendForCpm = spend === null ? null : spend * 1000

  return {
    spend,
    impressions,
    clicks,
    fans,
    cpm: calculateHistoricalRatio(spendForCpm, impressions),
    ctr: calculateHistoricalRatio(clicks, impressions),
    clickCost: calculateHistoricalRatio(spend, clicks),
    costPerFan: calculateHistoricalRatio(spend, fans),
    conversionRate: calculateHistoricalRatio(messageLead, clicks),
    play3s,
    threeSecondRate: calculateHistoricalRatio(play3s, impressions),
    play5s,
    fiveSecondRate: calculateHistoricalRatio(play5s, impressions),
    play50Percent,
    play50Rate: calculateHistoricalRatio(play50Percent, impressions),
    completedPlay,
    completePlayRate: calculateHistoricalRatio(completedPlay, impressions),
    messageEntry,
    messageOpen,
    messageLead,
    formSubmit,
    groupBuyingLead,
    phone400,
    orders,
    entryRate: calculateHistoricalRatio(messageEntry, clicks),
    openRate: calculateHistoricalRatio(messageOpen, messageEntry),
    leadRate: calculateHistoricalRatio(normalizedTotalLead, messageOpen),
    costPerEntry: calculateHistoricalRatio(spend, messageEntry),
    costPerOpen: calculateHistoricalRatio(spend, messageOpen),
    costPerPhone: calculateHistoricalRatio(spend, phone400),
    totalLead: normalizedTotalLead,
    newLead,
    validLead,
    duplicateLead,
    invalidLead,
    validRate: calculateHistoricalRatio(validLead, normalizedTotalLead),
    duplicateRate: calculateHistoricalRatio(duplicateLead, normalizedTotalLead),
    invalidRate: calculateHistoricalRatio(invalidLead, normalizedTotalLead),
    profileCreate,
    profileRate: calculateHistoricalRatio(profileCreate, normalizedTotalLead),
    addV,
    addVRate: calculateHistoricalRatio(addV, profileCreate),
    firstVisit,
    repeatVisit,
    totalVisit: normalizedTotalVisit,
    newCustomerVisit: firstVisit,
    firstDeal,
    repeatDeal,
    totalDeal: normalizedTotalDeal,
    newCustomerDeal: firstDeal,
    firstRevenue,
    repeatRevenue,
    totalRevenue: normalizedTotalRevenue,
    newCustomerRevenue: newRevenue,
    newRevenue,
    visitRate: calculateHistoricalRatio(firstVisit, profileCreate),
    dealRate: calculateHistoricalRatio(normalizedTotalDeal, normalizedTotalVisit),
    firstDealRate: calculateHistoricalRatio(firstDeal, firstVisit),
    repeatDealRate: calculateHistoricalRatio(repeatDeal, repeatVisit),
    newCustomerDealRate: calculateHistoricalRatio(normalizedTotalDeal, normalizedTotalVisit),
    costPerLead: calculateHistoricalRatio(spend, normalizedTotalLead),
    costPerValidLead: calculateHistoricalRatio(spend, validLead),
    profileCost: calculateHistoricalRatio(spend, profileCreate),
    costPerAddV: calculateHistoricalRatio(spend, addV),
    costPerVisit: calculateHistoricalRatio(spend, normalizedTotalVisit),
    costPerDeal: calculateHistoricalRatio(spend, normalizedTotalDeal),
    dealUnitPrice: calculateHistoricalRatio(normalizedTotalRevenue, normalizedTotalDeal),
    firstUnitPrice: calculateHistoricalRatio(firstRevenue, firstDeal),
    repeatUnitPrice: calculateHistoricalRatio(repeatRevenue, repeatDeal),
    newCustomerUnitPrice: calculateHistoricalRatio(normalizedTotalRevenue, normalizedTotalDeal),
    roi: calculateHistoricalRatio(newRevenue, spend),
    actualOnlineDays: selectedDayCount,
    historicalPlanCount: null,
    materialIdCount: null,
    overallRating: '',
    overallReason: '',
  }
}

function normalizeDeliveryMonitoringDate(value: string | null | undefined) {
  return value ? value.slice(0, 10) : ''
}

function filterDeliveryMonitoringRowsByDateRange(
  rows: OverviewDeliveryMonitoringTrendPoint[],
  startDate: string,
  endDate: string,
) {
  return rows.filter((row) => {
    const rowDate = normalizeDeliveryMonitoringDate(row.date)
    return (!startDate || rowDate >= startDate) && (!endDate || rowDate <= endDate)
  })
}

function hasDeliveryMonitoringActivity(row: OverviewDeliveryMonitoringTrendPoint) {
  return [
    row.spend,
    row.impressions,
    row.clicks,
    row.messageEntry,
    row.messageOpen,
    row.messageLead,
  ].some((value) => (getHistoricalNumber(value) ?? 0) > 0)
}

function filterRecentContinuousDeliveryRows(
  rows: OverviewDeliveryMonitoringTrendPoint[],
) {
  const latestActiveIndex = [...rows]
    .reverse()
    .findIndex((row) => hasDeliveryMonitoringActivity(row))

  if (latestActiveIndex < 0) {
    return rows
  }

  const endIndex = rows.length - 1 - latestActiveIndex
  let startIndex = endIndex

  while (
    startIndex > 0
    && hasDeliveryMonitoringActivity(rows[startIndex - 1])
  ) {
    startIndex -= 1
  }

  return rows.slice(startIndex, endIndex + 1)
}

const DELIVERY_MONITORING_ADDITIVE_AVERAGE_KEYS = new Set<string>([
  'spend',
  'impressions',
  'clicks',
  'messageEntry',
  'messageOpen',
  'messageLead',
  'totalLead',
  'newLead',
  'validLead',
  'duplicateLead',
  'invalidLead',
  'profileCreate',
  'addV',
])

function shouldCompareDailyAverageForDeliveryMonitoringMetric(
  metric: DeliveryMonitoringCardMetricConfig,
) {
  return DELIVERY_MONITORING_ADDITIVE_AVERAGE_KEYS.has(
    metric.summaryKey ?? metric.key,
  )
}

function addDaysToDeliveryMonitoringDate(value: string, amount: number) {
  const parts = value.split('-').map((item) => Number(item))
  const [year, month, day] = parts
  if (!year || !month || !day) {
    return ''
  }

  const date = new Date(Date.UTC(year, month - 1, day))
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

function getLatestDeliveryMonitoringTrendDate(
  rows: OverviewDeliveryMonitoringTrendPoint[],
) {
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const rowDate = normalizeDeliveryMonitoringDate(rows[index]?.date)
    if (rowDate) {
      return rowDate
    }
  }

  return ''
}

function getEarliestDeliveryMonitoringTrendDate(
  rows: OverviewDeliveryMonitoringTrendPoint[],
) {
  for (let index = 0; index < rows.length; index += 1) {
    const rowDate = normalizeDeliveryMonitoringDate(rows[index]?.date)
    if (rowDate) {
      return rowDate
    }
  }

  return ''
}

function resolveDeliveryMonitoringDateRange(
  startDate: string,
  endDate: string,
  minDate: string,
  maxDate: string,
) {
  let normalizedStartDate = normalizeDeliveryMonitoringDate(startDate)
  let normalizedEndDate = normalizeDeliveryMonitoringDate(endDate)

  if (
    normalizedStartDate
    && normalizedEndDate
    && normalizedStartDate > normalizedEndDate
  ) {
    const nextStartDate = normalizedEndDate
    normalizedEndDate = normalizedStartDate
    normalizedStartDate = nextStartDate
  }

  if (!normalizedStartDate) {
    normalizedStartDate = minDate || normalizedEndDate
  }
  if (!normalizedEndDate) {
    normalizedEndDate = maxDate || normalizedStartDate
  }

  if (minDate && normalizedStartDate < minDate) {
    normalizedStartDate = minDate
  }
  if (maxDate && normalizedStartDate > maxDate) {
    normalizedStartDate = maxDate
  }
  if (minDate && normalizedEndDate < minDate) {
    normalizedEndDate = minDate
  }
  if (maxDate && normalizedEndDate > maxDate) {
    normalizedEndDate = maxDate
  }

  if (
    normalizedStartDate
    && normalizedEndDate
    && normalizedStartDate > normalizedEndDate
  ) {
    normalizedStartDate = normalizedEndDate
  }

  return {
    startDate: normalizedStartDate,
    endDate: normalizedEndDate,
  }
}

function buildDeliveryMonitoringMetricMaterial(
  rows: OverviewDeliveryMonitoringTrendPoint[],
  sourceMaterial: OverviewMaterialDetail,
) {
  return {
    ...sourceMaterial,
    historicalSummary: buildDeliveryMonitoringHistoricalSummary(rows),
  } as OverviewMaterialDetail
}

function getDeliveryMonitoringAggregatedMetricValue(
  rows: OverviewDeliveryMonitoringTrendPoint[],
  sourceMaterial: OverviewMaterialDetail,
  metric: DeliveryMonitoringCardMetricConfig,
) {
  if (rows.length === 0) {
    return null
  }

  const metricMaterial = buildDeliveryMonitoringMetricMaterial(rows, sourceMaterial)
  const value = getHistoricalNumber(
    getHistoricalFieldValue(metricMaterial, metric) as OverviewHistoricalMetricValue,
  )

  if (value === null) {
    return null
  }

  return value
}

function getDeliveryMonitoringDailyAverageMetricValue(
  rows: OverviewDeliveryMonitoringTrendPoint[],
  sourceMaterial: OverviewMaterialDetail,
  metric: DeliveryMonitoringCardMetricConfig,
) {
  const value = getDeliveryMonitoringAggregatedMetricValue(
    rows,
    sourceMaterial,
    metric,
  )

  return calculateHistoricalRatio(value, rows.length)
}

function calculateDeliveryMonitoringDeltaPercent(
  currentValue: OverviewHistoricalMetricValue,
  baselineValue: OverviewHistoricalMetricValue,
) {
  const current = getHistoricalNumber(currentValue)
  const baseline = getHistoricalNumber(baselineValue)

  if (current === null || baseline === null || baseline <= 0) {
    return null
  }

  return (current - baseline) / baseline
}

function buildDeliveryMonitoringPoints(
  values: number[],
  width: number,
  height: number,
) {
  if (values.length === 0) {
    return []
  }

  const maxValue = Math.max(...values)
  const minValue = Math.min(...values)
  const range = maxValue - minValue

  return values
    .map((value, index) => {
      const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width
      const normalized = range === 0 ? 0.5 : (value - minValue) / range
      const y = height - normalized * height
      return { x, y }
    })
}

function buildDeliveryMonitoringPath(
  values: number[],
  width: number,
  height: number,
) {
  const points = buildDeliveryMonitoringPoints(values, width, height)

  return points
    .map((point, index) => {
      return `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`
    })
    .join(' ')
}

function buildDeliveryMonitoringSeries(
  rows: OverviewDeliveryMonitoringTrendPoint[],
  metricKeys: OverviewDeliveryMonitoringMetricKey[],
) {
  return metricKeys
    .map((key) => {
      const option = getDeliveryMonitoringMetricOption(key)
      if (!option) {
        return null
      }

      const values = rows.map((row) => getHistoricalNumber(row[key]) ?? 0)
      const points = buildDeliveryMonitoringPoints(
        values,
        DELIVERY_MONITORING_CHART_WIDTH,
        DELIVERY_MONITORING_CHART_HEIGHT,
      )
      return {
        ...option,
        points,
        path: buildDeliveryMonitoringPath(
          values,
          DELIVERY_MONITORING_CHART_WIDTH,
          DELIVERY_MONITORING_CHART_HEIGHT,
        ),
      }
    })
    .filter((item): item is DeliveryMonitoringMetricOption & {
      points: Array<{ x: number; y: number }>
      path: string
    } => item !== null)
}

const NATURAL_DAY_IN_MS = 24 * 60 * 60 * 1000

function parseNaturalDate(value: string | null | undefined) {
  if (!value) {
    return null
  }

  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) {
    return null
  }

  const parsedDate = new Date(year, month - 1, day)
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate
}

function formatDetailMetaCount(value: number | null | undefined, unit: string) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  return `${formatInteger(value)} ${unit}`
}

function formatExistenceDays(
  firstOnlineDate: string | null | undefined,
  lastOnlineDate: string | null | undefined,
) {
  const firstDate = parseNaturalDate(firstOnlineDate)
  const lastDate = parseNaturalDate(lastOnlineDate)

  if (!firstDate || !lastDate) {
    return '--'
  }

  const isAscending = firstDate.getTime() <= lastDate.getTime()
  const startDate = isAscending ? firstDate : lastDate
  const endDate = isAscending ? lastDate : firstDate
  const dayCount =
    Math.floor((endDate.getTime() - startDate.getTime()) / NATURAL_DAY_IN_MS) + 1

  return `${formatInteger(dayCount)} 天`
}

function OverviewDetailDrawer({
  filters,
  materials,
  totalRows,
  currentPage,
  pageCount,
  pageSize,
  selectedCanonicalMaterialName,
  materialPreview,
  material,
  detailLoading,
  detailErrorMessage,
  onSelect,
  onPageChange,
  onRetry,
  onClose,
}: OverviewDetailDrawerProps) {
  const [deliveryMonitoringUiState, setDeliveryMonitoringUiState] =
    useState<DeliveryMonitoringUiState>(() => (
      createDefaultDeliveryMonitoringUiState(selectedCanonicalMaterialName)
    ))
  const {
    defaultScheme: deliveryMonitoringDefaultMetricScheme,
    customSchemes: deliveryMonitoringCustomMetricSchemes,
    activeSchemeId: activeDeliveryMonitoringMetricSchemeId,
    activeSchemeName: activeDeliveryMonitoringMetricSchemeName,
    activeSchemeSource: activeDeliveryMonitoringMetricSchemeSource,
    selectedMetricKeys: selectedDeliveryMonitoringSchemeMetricKeys,
    applyMetricScheme: applyDeliveryMonitoringMetricScheme,
    applyTemporaryMetricScheme: applyTemporaryDeliveryMonitoringMetricScheme,
    createMetricScheme: createDeliveryMonitoringMetricScheme,
    overwriteMetricScheme: overwriteDeliveryMonitoringMetricScheme,
    deleteMetricScheme: deleteDeliveryMonitoringMetricScheme,
  } = useOverviewMetricSchemes<DeliveryMonitoringCardMetricKey>(
    DELIVERY_MONITORING_CARD_SCHEME_CONFIG,
  )
  const [deliveryMonitoringHover, setDeliveryMonitoringHover] =
    useState<DeliveryMonitoringHoverState | null>(null)
  const [
    selectedDeliveryMonitoringPlanDate,
    setSelectedDeliveryMonitoringPlanDate,
  ] = useState('')
  const [
    deliveryMonitoringPlanDetail,
    setDeliveryMonitoringPlanDetail,
  ] = useState<OverviewDeliveryMonitoringPlanDetail | null>(null)
  const [
    deliveryMonitoringPlanDetailLoading,
    setDeliveryMonitoringPlanDetailLoading,
  ] = useState(false)
  const [
    deliveryMonitoringPlanDetailErrorMessage,
    setDeliveryMonitoringPlanDetailErrorMessage,
  ] = useState<string | null>(null)
  const [
    deliveryMonitoringPlanDetailReloadKey,
    setDeliveryMonitoringPlanDetailReloadKey,
  ] = useState(0)
  useEffect(() => {
    setDeliveryMonitoringHover(null)
    setSelectedDeliveryMonitoringPlanDate('')
    setDeliveryMonitoringPlanDetail(null)
    setDeliveryMonitoringPlanDetailLoading(false)
    setDeliveryMonitoringPlanDetailErrorMessage(null)
    setDeliveryMonitoringUiState((current) => ({
      ...createDefaultDeliveryMonitoringUiState(selectedCanonicalMaterialName),
      chartMetricKeys: current.chartMetricKeys,
    }))
  }, [selectedCanonicalMaterialName])
  const effectiveDeliveryMonitoringHover =
    deliveryMonitoringUiState.materialKey === selectedCanonicalMaterialName
      ? deliveryMonitoringHover
      : null
  const effectiveDeliveryMonitoringUiState =
    deliveryMonitoringUiState.materialKey === selectedCanonicalMaterialName
      ? deliveryMonitoringUiState
      : createDefaultDeliveryMonitoringUiState(selectedCanonicalMaterialName)
  const deliveryMonitoringPeriod = effectiveDeliveryMonitoringUiState.period
  const customDeliveryMonitoringStartDate =
    effectiveDeliveryMonitoringUiState.customStartDate
  const customDeliveryMonitoringEndDate =
    effectiveDeliveryMonitoringUiState.customEndDate
  const selectedDeliveryMonitoringChartMetricKeys =
    effectiveDeliveryMonitoringUiState.chartMetricKeys
  const selectedDeliveryMonitoringCardMetricKeys =
    selectedDeliveryMonitoringSchemeMetricKeys.slice(0, 8)
  const deliveryMonitoringChartMetricNotice =
    effectiveDeliveryMonitoringUiState.chartMetricNotice
  const displayMaterial = material ?? materialPreview
  const startRow = totalRows === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const endRow = totalRows === 0 ? 0 : Math.min(currentPage * pageSize, totalRows)
  const selectedMaterialName = formatText(displayMaterial?.primaryMaterialName)
  const detailMetaItems = [
    {
      label: '分数',
      value: formatScore(displayMaterial?.finalScore),
    },
    {
      label: '存在天数',
      value: formatExistenceDays(displayMaterial?.firstOnlineDate, displayMaterial?.lastOnlineDate),
    },
    {
      label: '投放天数',
      value: formatDetailMetaCount(material?.actualOnlineDays, '天'),
    },
    {
      label: '存在计划',
      value: formatDetailMetaCount(material?.historicalPlanCount, '个'),
    },
  ]
  const deliveryMonitoringTrend = material?.deliveryMonitoring.trend
  const materialFirstDeliveryDate = normalizeDeliveryMonitoringDate(
    material?.deliveryMonitoring.firstDeliveryDate,
  ) || getEarliestDeliveryMonitoringTrendDate(deliveryMonitoringTrend ?? [])
  const materialLatestDeliveryDate = normalizeDeliveryMonitoringDate(
    material?.deliveryMonitoring.latestDeliveryDate,
  ) || getLatestDeliveryMonitoringTrendDate(deliveryMonitoringTrend ?? [])
  const materialCurrentRoundStartDate = normalizeDeliveryMonitoringDate(
    material?.deliveryMonitoring.currentRoundStartDate,
  )
  const deliveryMonitoringFullRangeRows = useMemo(
    () => filterDeliveryMonitoringRowsByDateRange(
      deliveryMonitoringTrend ?? [],
      materialFirstDeliveryDate,
      materialLatestDeliveryDate,
    ),
    [
      deliveryMonitoringTrend,
      materialFirstDeliveryDate,
      materialLatestDeliveryDate,
    ],
  )
  const deliveryMonitoringCurrentRoundRows = useMemo(
    () => {
      if (materialCurrentRoundStartDate) {
        return filterDeliveryMonitoringRowsByDateRange(
          deliveryMonitoringFullRangeRows,
          materialCurrentRoundStartDate,
          materialLatestDeliveryDate,
        )
      }

      const rowsBeforeLatestDeliveryDate = materialLatestDeliveryDate
        ? filterDeliveryMonitoringRowsByDateRange(
            deliveryMonitoringFullRangeRows,
            '',
            materialLatestDeliveryDate,
          )
        : deliveryMonitoringFullRangeRows

      return filterRecentContinuousDeliveryRows(rowsBeforeLatestDeliveryDate)
    },
    [
      deliveryMonitoringFullRangeRows,
      materialCurrentRoundStartDate,
      materialLatestDeliveryDate,
    ],
  )
  const effectiveMaterialFirstDeliveryDate =
    materialFirstDeliveryDate
    || getEarliestDeliveryMonitoringTrendDate(deliveryMonitoringFullRangeRows)
  const effectiveMaterialCurrentRoundStartDate =
    materialCurrentRoundStartDate
    || getEarliestDeliveryMonitoringTrendDate(deliveryMonitoringCurrentRoundRows)
  const effectiveMaterialLatestDeliveryDate =
    materialLatestDeliveryDate
    || getLatestDeliveryMonitoringTrendDate(deliveryMonitoringFullRangeRows)
  const defaultDeliveryMonitoringRange = resolveDeliveryMonitoringDateRange(
    effectiveMaterialFirstDeliveryDate,
    effectiveMaterialLatestDeliveryDate,
    effectiveMaterialFirstDeliveryDate,
    effectiveMaterialLatestDeliveryDate,
  )
  const quickDeliveryMonitoringRange = deliveryMonitoringPeriod === 'custom'
    ? defaultDeliveryMonitoringRange
    : resolveDeliveryMonitoringDateRange(
        addDaysToDeliveryMonitoringDate(
          effectiveMaterialLatestDeliveryDate,
          -(deliveryMonitoringPeriod - 1),
        ),
        effectiveMaterialLatestDeliveryDate,
        effectiveMaterialFirstDeliveryDate,
        effectiveMaterialLatestDeliveryDate,
      )
  const customDeliveryMonitoringRange = resolveDeliveryMonitoringDateRange(
    customDeliveryMonitoringStartDate || effectiveMaterialFirstDeliveryDate,
    customDeliveryMonitoringEndDate || effectiveMaterialLatestDeliveryDate,
    effectiveMaterialFirstDeliveryDate,
    effectiveMaterialLatestDeliveryDate,
  )
  const deliveryMonitoringRangeStartDate =
    deliveryMonitoringPeriod === 'custom'
      ? customDeliveryMonitoringRange.startDate
      : quickDeliveryMonitoringRange.startDate
  const deliveryMonitoringRangeEndDate =
    deliveryMonitoringPeriod === 'custom'
      ? customDeliveryMonitoringRange.endDate
      : quickDeliveryMonitoringRange.endDate
  const deliveryMonitoringRows = useMemo(
    () => filterDeliveryMonitoringRowsByDateRange(
      deliveryMonitoringFullRangeRows,
      deliveryMonitoringRangeStartDate,
      deliveryMonitoringRangeEndDate,
    ),
    [
      deliveryMonitoringFullRangeRows,
      deliveryMonitoringRangeEndDate,
      deliveryMonitoringRangeStartDate,
    ],
  )
  const deliveryMonitoringBaselineRows = useMemo(
    () => deliveryMonitoringFullRangeRows.filter((row) => {
      const rowDate = normalizeDeliveryMonitoringDate(row.date)
      return rowDate && rowDate < deliveryMonitoringRangeStartDate
    }),
    [deliveryMonitoringFullRangeRows, deliveryMonitoringRangeStartDate],
  )
  const deliveryMonitoringCardMetricOptions = useMemo(
    () => DELIVERY_MONITORING_CARD_METRICS.map((metric) => ({
      key: metric.key,
      label: metric.label,
      group: metric.group,
      availability: 'available' as const,
    })),
    [],
  )
  const deliveryMonitoringVisibleCardMetrics = useMemo(
    () => selectedDeliveryMonitoringCardMetricKeys
      .map((key) => DELIVERY_MONITORING_CARD_METRICS.find((metric) => metric.key === key))
      .filter((metric): metric is DeliveryMonitoringCardMetricConfig => Boolean(metric)),
    [selectedDeliveryMonitoringCardMetricKeys],
  )
  const deliveryMonitoringCurrentCards = useMemo(
    () => deliveryMonitoringVisibleCardMetrics.map((metric) => {
      const compareDailyAverage =
        shouldCompareDailyAverageForDeliveryMonitoringMetric(metric)
      const currentValue = material
        ? getDeliveryMonitoringAggregatedMetricValue(
            deliveryMonitoringRows,
            material,
            metric,
          )
        : null
      const currentComparableValue = material
        ? (
            compareDailyAverage
              ? getDeliveryMonitoringDailyAverageMetricValue(
                  deliveryMonitoringRows,
                  material,
                  metric,
                )
              : currentValue
          )
        : null
      const baselineValue = material
        ? (
            compareDailyAverage
              ? getDeliveryMonitoringDailyAverageMetricValue(
                  deliveryMonitoringBaselineRows,
                  material,
                  metric,
                )
              : getDeliveryMonitoringAggregatedMetricValue(
                  deliveryMonitoringBaselineRows,
                  material,
                  metric,
                )
          )
        : null

      return {
        metric,
        currentValue,
        baselineValue,
        deltaPercent: calculateDeliveryMonitoringDeltaPercent(
          currentComparableValue,
          baselineValue,
        ),
      }
    }),
    [
      deliveryMonitoringBaselineRows,
      deliveryMonitoringRows,
      deliveryMonitoringVisibleCardMetrics,
      material,
    ],
  )
  const deliveryMonitoringVisibleChartKeys = useMemo(
    () => deliveryMonitoringVisibleCardMetrics
      .map((metric) => metric.chartMetricKey)
      .filter((key): key is OverviewDeliveryMonitoringMetricKey => Boolean(key)),
    [deliveryMonitoringVisibleCardMetrics],
  )
  const deliveryMonitoringVisibleChartKeySet = useMemo(
    () => new Set(deliveryMonitoringVisibleChartKeys),
    [deliveryMonitoringVisibleChartKeys],
  )
  const effectiveSelectedDeliveryMonitoringMetricKeys = useMemo(() => {
    const selectedKeys = selectedDeliveryMonitoringChartMetricKeys.filter(
      (key) => deliveryMonitoringVisibleChartKeySet.has(key),
    )
    if (selectedKeys.length > 0) {
      return selectedKeys.slice(0, 3)
    }

    return deliveryMonitoringVisibleChartKeys.slice(0, 1)
  }, [
    deliveryMonitoringVisibleChartKeySet,
    deliveryMonitoringVisibleChartKeys,
    selectedDeliveryMonitoringChartMetricKeys,
  ])
  const deliveryMonitoringSeries = useMemo(
    () => buildDeliveryMonitoringSeries(
      deliveryMonitoringRows,
      effectiveSelectedDeliveryMonitoringMetricKeys,
    ),
    [deliveryMonitoringRows, effectiveSelectedDeliveryMonitoringMetricKeys],
  )
  const deliveryMonitoringHoverRow = effectiveDeliveryMonitoringHover
    ? deliveryMonitoringRows[effectiveDeliveryMonitoringHover.index]
    : null
  const deliveryMonitoringTooltipLeft = effectiveDeliveryMonitoringHover
    ? Math.min(Math.max(effectiveDeliveryMonitoringHover.xPercent, 14), 86)
    : 50
  const deliveryMonitoringPlanDetailFilters = useMemo(
    () => ({
      startDate: filters.startDate,
      endDate: filters.endDate,
      judgmentDate: filters.judgmentDate,
      selectedType: filters.selectedType,
      selectedModule: filters.selectedModule,
    }),
    [
      filters.endDate,
      filters.judgmentDate,
      filters.selectedModule,
      filters.selectedType,
      filters.startDate,
    ],
  )
  useEffect(() => {
    if (!selectedDeliveryMonitoringPlanDate) {
      return
    }

    if (
      (deliveryMonitoringRangeStartDate
        && selectedDeliveryMonitoringPlanDate < deliveryMonitoringRangeStartDate)
      || (deliveryMonitoringRangeEndDate
        && selectedDeliveryMonitoringPlanDate > deliveryMonitoringRangeEndDate)
    ) {
      setSelectedDeliveryMonitoringPlanDate('')
      setDeliveryMonitoringPlanDetail(null)
      setDeliveryMonitoringPlanDetailErrorMessage(null)
      setDeliveryMonitoringPlanDetailLoading(false)
    }
  }, [
    deliveryMonitoringRangeEndDate,
    deliveryMonitoringRangeStartDate,
    selectedDeliveryMonitoringPlanDate,
  ])

  useEffect(() => {
    if (!selectedDeliveryMonitoringPlanDate || !selectedCanonicalMaterialName) {
      setDeliveryMonitoringPlanDetail(null)
      setDeliveryMonitoringPlanDetailLoading(false)
      setDeliveryMonitoringPlanDetailErrorMessage(null)
      return undefined
    }

    let cancelled = false
    setDeliveryMonitoringPlanDetailLoading(true)
    setDeliveryMonitoringPlanDetailErrorMessage(null)

    fetchOverviewMaterialPlanDetail(
      deliveryMonitoringPlanDetailFilters,
      selectedCanonicalMaterialName,
      selectedDeliveryMonitoringPlanDate,
    )
      .then((detail) => {
        if (cancelled) {
          return
        }

        setDeliveryMonitoringPlanDetail(detail)
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return
        }

        setDeliveryMonitoringPlanDetail(null)
        setDeliveryMonitoringPlanDetailErrorMessage(
          error instanceof Error ? error.message : '当日计划明细加载失败',
        )
      })
      .finally(() => {
        if (!cancelled) {
          setDeliveryMonitoringPlanDetailLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    deliveryMonitoringPlanDetailFilters,
    deliveryMonitoringPlanDetailReloadKey,
    selectedCanonicalMaterialName,
    selectedDeliveryMonitoringPlanDate,
  ])

  function updateDeliveryMonitoringUiState(
    updater: (current: DeliveryMonitoringUiState) => DeliveryMonitoringUiState,
  ) {
    setDeliveryMonitoringHover(null)
    setDeliveryMonitoringUiState((current) => {
      const scopedState = current.materialKey === selectedCanonicalMaterialName
        ? current
        : createDefaultDeliveryMonitoringUiState(selectedCanonicalMaterialName)
      return updater(scopedState)
    })
  }

  function getDeliveryMonitoringCardMetricKeysForScheme(schemeId: string) {
    if (schemeId === DELIVERY_MONITORING_CARD_DEFAULT_SCHEME.id) {
      return DELIVERY_MONITORING_CARD_DEFAULT_METRICS
    }

    return deliveryMonitoringCustomMetricSchemes.find(
      (scheme) => scheme.id === schemeId,
    )?.selectedMetrics ?? selectedDeliveryMonitoringCardMetricKeys
  }

  function syncDeliveryMonitoringChartMetrics(
    metricKeys: DeliveryMonitoringCardMetricKey[],
  ) {
    const limitedMetricKeys = metricKeys.slice(0, 8)
    const visibleChartKeySet = new Set(
      limitedMetricKeys
        .map((key) => DELIVERY_MONITORING_CARD_METRICS.find(
          (item) => item.key === key,
        )?.chartMetricKey)
        .filter((key): key is OverviewDeliveryMonitoringMetricKey => Boolean(key)),
    )
    const fallbackChartMetricKey =
      Array.from(visibleChartKeySet)[0] ?? 'spend'

    updateDeliveryMonitoringUiState((current) => {
      const stillVisibleKeys = current.chartMetricKeys.filter((key) => (
        visibleChartKeySet.has(key)
      ))

      return {
        ...current,
        chartMetricKeys: stillVisibleKeys.length > 0
          ? stillVisibleKeys.slice(0, 3)
          : [fallbackChartMetricKey],
        chartMetricNotice: null,
      }
    })
  }

  function handleApplyDeliveryMonitoringCardMetricScheme(schemeId: string) {
    applyDeliveryMonitoringMetricScheme(schemeId)
    syncDeliveryMonitoringChartMetrics(
      getDeliveryMonitoringCardMetricKeysForScheme(schemeId),
    )
  }

  function handleApplyDeliveryMonitoringCardMetrics(
    metricKeys: DeliveryMonitoringCardMetricKey[],
  ) {
    const limitedMetricKeys = metricKeys.slice(0, 8)
    applyTemporaryDeliveryMonitoringMetricScheme(limitedMetricKeys)
    syncDeliveryMonitoringChartMetrics(limitedMetricKeys)
  }

  function handleCreateDeliveryMonitoringCardMetricScheme(
    name: string,
    metricKeys: DeliveryMonitoringCardMetricKey[],
  ) {
    const limitedMetricKeys = metricKeys.slice(0, 8)
    const error = createDeliveryMonitoringMetricScheme(name, limitedMetricKeys)
    if (!error) {
      syncDeliveryMonitoringChartMetrics(limitedMetricKeys)
    }

    return error
  }

  function handleOverwriteDeliveryMonitoringCardMetricScheme(
    schemeId: string,
    name: string,
    metricKeys: DeliveryMonitoringCardMetricKey[],
  ) {
    const limitedMetricKeys = metricKeys.slice(0, 8)
    const error = overwriteDeliveryMonitoringMetricScheme(
      schemeId,
      name,
      limitedMetricKeys,
    )
    if (!error) {
      syncDeliveryMonitoringChartMetrics(limitedMetricKeys)
    }

    return error
  }

  function handleDeleteDeliveryMonitoringCardMetricScheme(schemeId: string) {
    const wasActive = activeDeliveryMonitoringMetricSchemeId === schemeId
    const error = deleteDeliveryMonitoringMetricScheme(schemeId)
    if (!error && wasActive) {
      syncDeliveryMonitoringChartMetrics(DELIVERY_MONITORING_CARD_DEFAULT_METRICS)
    }

    return error
  }

  function handleToggleDeliveryMonitoringChartMetric(
    chartMetricKey: OverviewDeliveryMonitoringMetricKey,
  ) {
    updateDeliveryMonitoringUiState((current) => {
      const visibleCurrentKeys = current.chartMetricKeys.filter((key) => (
        deliveryMonitoringVisibleChartKeySet.has(key)
      ))

      if (visibleCurrentKeys.includes(chartMetricKey)) {
        if (visibleCurrentKeys.length <= 1) {
          return {
            ...current,
            chartMetricKeys: visibleCurrentKeys,
            chartMetricNotice: '图表至少保留 1 个指标。',
          }
        }

        return {
          ...current,
          chartMetricKeys: visibleCurrentKeys.filter((key) => key !== chartMetricKey),
          chartMetricNotice: null,
        }
      }

      if (visibleCurrentKeys.length >= 3) {
        return {
          ...current,
          chartMetricKeys: visibleCurrentKeys,
          chartMetricNotice: '图表最多同时展示 3 个指标，请先取消一个。',
        }
      }

      return {
        ...current,
        chartMetricKeys: [...visibleCurrentKeys, chartMetricKey],
        chartMetricNotice: null,
      }
    })
  }

  function getDeliveryMonitoringChartHoverState(
    event: DeliveryMonitoringChartPointerEvent,
  ) {
    if (deliveryMonitoringRows.length <= 0) {
      return null
    }

    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = rect.width > 0
      ? Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1)
      : 0
    const index = deliveryMonitoringRows.length === 1
      ? 0
      : Math.round(ratio * (deliveryMonitoringRows.length - 1))
    const xPercent = deliveryMonitoringRows.length === 1
      ? 50
      : (index / (deliveryMonitoringRows.length - 1)) * 100

    return { index, xPercent }
  }

  function handleDeliveryMonitoringChartPointerMove(
    event: PointerEvent<SVGSVGElement>,
  ) {
    const hoverState = getDeliveryMonitoringChartHoverState(event)
    if (!hoverState) {
      return
    }

    setDeliveryMonitoringHover((current) => (
      current?.index === hoverState.index ? current : hoverState
    ))
  }

  function handleDeliveryMonitoringChartClick(
    event: MouseEvent<SVGSVGElement>,
  ) {
    const hoverState = getDeliveryMonitoringChartHoverState(event)
    if (!hoverState) {
      return
    }

    const row = deliveryMonitoringRows[hoverState.index]
    const rowDate = normalizeDeliveryMonitoringDate(row?.date)
    if (!rowDate) {
      return
    }

    setDeliveryMonitoringHover(hoverState)
    setSelectedDeliveryMonitoringPlanDate(rowDate)
  }

  return (
    <section className="overview-workbench">
      <aside className="overview-workbench__sidebar">
        <div className="overview-workbench__sidebar-content">
          <div className="overview-workbench__sidebar-list">
            {materials.map((item) => (
              <button
                key={item.canonicalMaterialName}
                type="button"
                className={[
                  'overview-workbench__material-item',
                  selectedCanonicalMaterialName === item.canonicalMaterialName
                    ? 'is-active'
                    : '',
                  item.finalScore !== null && item.finalScore < 60
                    ? 'is-high-risk'
                    : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => onSelect(item.canonicalMaterialName)}
              >
                <strong
                  className="overview-workbench__material-title"
                  title={formatText(item.primaryMaterialName)}
                >
                  {formatText(item.primaryMaterialName)}
                </strong>

                <div className="overview-workbench__material-meta">
                  <div className="overview-workbench__material-badges">
                    <OverviewStatusBadge
                      label={item.status}
                      tone={getStatusTone(item.status)}
                    />
                    <OverviewStatusBadge
                      label={item.tag}
                      tone={getTagTone(item.tag)}
                      title={item.tagHoverReason}
                    />
                  </div>

                  <span className="overview-workbench__material-score">
                    {formatTotalScore(item.finalScore)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="overview-workbench__sidebar-footer">
          <p className="overview-pagination__summary">
            当前显示 {formatInteger(startRow)} - {formatInteger(endRow)} /{' '}
            {formatInteger(totalRows)}
          </p>

          <div className="overview-pagination__actions">
            <button
              type="button"
              className="overview-link-button"
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage <= 1}
            >
              上一页
            </button>

            <span className="overview-pagination__status">
              {formatInteger(currentPage)} / {formatInteger(pageCount)}
            </span>

            <button
              type="button"
              className="overview-link-button"
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage >= pageCount}
            >
              下一页
            </button>
          </div>
        </div>
      </aside>

      <section className="overview-workbench__detail">
        <header className="overview-workbench__detail-header">
          <div className="overview-workbench__detail-header-main">
            <h2 className="overview-workbench__detail-title">{selectedMaterialName}</h2>
          </div>

          <div className="overview-workbench__detail-meta">
            {detailMetaItems.map((item) => (
              <div key={item.label} className="overview-workbench__detail-meta-item">
                <span className="overview-workbench__detail-meta-label">{item.label}：</span>
                <strong className="overview-workbench__detail-meta-value">{item.value}</strong>
              </div>
            ))}
          </div>

          <div className="overview-workbench__detail-header-side">
            <button
              type="button"
              className="overview-link-button"
              onClick={onClose}
            >
              关闭
            </button>
          </div>
        </header>

        <div className="overview-workbench__detail-content">
          <section className="overview-modal__section overview-history-summary">
            <div className="overview-panel__header">
              <div>
                <h3 className="overview-modal__section-title">历史数据汇总</h3>
              </div>
            </div>

            {detailLoading ? (
              <div className="overview-modal__detail-state">
                <p className="overview-modal__hint">历史累计数据加载中...</p>
              </div>
            ) : detailErrorMessage ? (
              <div className="overview-modal__detail-state overview-modal__detail-state--error">
                <p className="overview-state-panel__text">{detailErrorMessage}</p>
                <button
                  type="button"
                  className="overview-link-button"
                  onClick={onRetry}
                >
                  重新加载
                </button>
              </div>
            ) : material ? (
              <div className="overview-history-summary__chain-grid">
                {HISTORICAL_CHAIN_MODULES.map((module) => (
                  <div
                    key={module.key}
                    className="overview-history-summary__chain-module"
                  >
                    <div className="overview-history-summary__chain-head">
                      <span>{module.title}</span>
                    </div>

                    <div className="overview-history-summary__chain-primary">
                      <strong className="overview-history-summary__chain-primary-value">
                        {formatHistoricalValue(
                          getHistoricalFieldValue(material, module.primary),
                          module.primary.type,
                          module.primary.percentDigits,
                        )}
                      </strong>
                    </div>

                    {module.auxiliary.length > 0 ? (
                      <div
                        className={[
                          'overview-history-summary__chain-aux-list',
                          module.auxiliary.length > 2 ? 'is-dense' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {module.auxiliary.map((field) => (
                          <div
                            key={field.key}
                            className="overview-history-summary__chain-aux"
                          >
                            <span>{field.label}</span>
                            <strong>
                              {formatHistoricalValue(
                                getHistoricalFieldValue(material, field),
                                field.type,
                                field.percentDigits,
                              )}
                            </strong>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <div className="overview-modal__detail-state">
                <p className="overview-modal__hint">暂无历史累计数据。</p>
              </div>
            )}
          </section>

          {!detailLoading && !detailErrorMessage && material ? (
            <section className="overview-modal__section overview-delivery-monitoring">
              <div className="overview-panel__header">
                <div>
                  <h3 className="overview-modal__section-title">本轮投放监测</h3>
                </div>
                <div className="overview-delivery-monitoring__header-side">
                  <div className="overview-delivery-monitoring__header-meta">
                    <span>
                      本轮起始日：{formatDate(effectiveMaterialCurrentRoundStartDate)}
                    </span>
                    <span>
                      最近投放日：{formatDate(effectiveMaterialLatestDeliveryDate)}
                    </span>
                  </div>
                  <div className="overview-delivery-monitoring__periods">
                    {DELIVERY_MONITORING_PERIOD_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        className={[
                          'overview-delivery-monitoring__period-button',
                          deliveryMonitoringPeriod === option.value ? 'is-active' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => {
                          updateDeliveryMonitoringUiState((current) => ({
                            ...current,
                            period: option.value,
                            chartMetricNotice: null,
                          }))
                          setDeliveryMonitoringHover(null)
                        }}
                      >
                        {option.label}
                      </button>
                    ))}
                    <div className="overview-delivery-monitoring__date-picker">
                      <DateRangePicker
                        label="监测区间"
                        startDate={deliveryMonitoringRangeStartDate}
                        endDate={deliveryMonitoringRangeEndDate}
                        onApply={(value) => {
                          const nextRange = resolveDeliveryMonitoringDateRange(
                            value.startDate,
                            value.endDate,
                            effectiveMaterialCurrentRoundStartDate,
                            effectiveMaterialLatestDeliveryDate,
                          )
                          updateDeliveryMonitoringUiState((current) => ({
                            ...current,
                            period: 'custom',
                            customStartDate: nextRange.startDate,
                            customEndDate: nextRange.endDate,
                            chartMetricNotice: null,
                          }))
                          setDeliveryMonitoringHover(null)
                        }}
                      />
                    </div>
                  </div>
                  <OverviewMetricSelector<DeliveryMonitoringCardMetricKey>
                    defaultScheme={deliveryMonitoringDefaultMetricScheme}
                    customSchemes={deliveryMonitoringCustomMetricSchemes}
                    activeSchemeId={activeDeliveryMonitoringMetricSchemeId}
                    activeSchemeName={activeDeliveryMonitoringMetricSchemeName}
                    activeSchemeSource={activeDeliveryMonitoringMetricSchemeSource}
                    selectedMetricKeys={selectedDeliveryMonitoringCardMetricKeys}
                    metricOptions={deliveryMonitoringCardMetricOptions}
                    metricGroupOrder={DELIVERY_MONITORING_CARD_GROUP_ORDER}
                    entryLabel="筛选指标"
                    modalTitle="筛选指标"
                    modalHint="最多选择 8 个指标；可临时应用，也可保存为本轮投放监测常用模板。"
                    temporaryHint="关闭保存后，本次配置仅临时用于本轮投放监测卡片。"
                    maxSelection={8}
                    compact
                    panelScope="workbench"
                    onApplyScheme={handleApplyDeliveryMonitoringCardMetricScheme}
                    onApplyTemporaryScheme={handleApplyDeliveryMonitoringCardMetrics}
                    onCreateScheme={handleCreateDeliveryMonitoringCardMetricScheme}
                    onOverwriteScheme={handleOverwriteDeliveryMonitoringCardMetricScheme}
                    onDeleteScheme={handleDeleteDeliveryMonitoringCardMetricScheme}
                  />
                </div>
              </div>

              {deliveryMonitoringCurrentCards.length > 0 ? (
                <div className="overview-delivery-monitoring__metric-grid">
                  {deliveryMonitoringCurrentCards.map((card) => {
                    const {
                      metric,
                      currentValue,
                      baselineValue,
                      deltaPercent,
                    } = card
                    const chartMetricKey = metric.chartMetricKey
                    const isSelected =
                      Boolean(
                        chartMetricKey
                        && effectiveSelectedDeliveryMonitoringMetricKeys.includes(
                          chartMetricKey,
                        ),
                      )
                    const cardClassName = [
                      'overview-delivery-monitoring__metric-card',
                      chartMetricKey ? 'is-chartable' : '',
                      isSelected ? 'is-selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')
                    const cardContent = (
                      <>
                        <span className="overview-delivery-monitoring__metric-card-label">
                          {metric.label}
                        </span>
                        <strong className="overview-delivery-monitoring__metric-card-value">
                          {formatHistoricalValue(
                            currentValue,
                            metric.type,
                            metric.percentDigits,
                          )}
                        </strong>
                        <div className="overview-delivery-monitoring__metric-card-meta">
                          <span>此前均值</span>
                          <strong>
                            {formatHistoricalValue(
                              baselineValue,
                              metric.type,
                              metric.percentDigits,
                            )}
                          </strong>
                        </div>
                        <div className="overview-delivery-monitoring__metric-card-meta">
                          <span>变化</span>
                          <strong>{formatSignedPercentChange(deltaPercent)}</strong>
                        </div>
                      </>
                    )

                    if (!chartMetricKey) {
                      return (
                        <div key={metric.key} className={cardClassName}>
                          {cardContent}
                        </div>
                      )
                    }

                    return (
                      <button
                        key={metric.key}
                        type="button"
                        className={cardClassName}
                        aria-pressed={isSelected}
                        onClick={() => {
                          handleToggleDeliveryMonitoringChartMetric(chartMetricKey)
                        }}
                      >
                        {cardContent}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <div className="overview-delivery-monitoring__plan-state">
                  <p>请至少选择一个指标。</p>
                </div>
              )}
              {deliveryMonitoringChartMetricNotice ? (
                <div className="overview-inline-note">
                  {deliveryMonitoringChartMetricNotice}
                </div>
              ) : null}

              <div className="overview-delivery-monitoring__trend-panel">
                {deliveryMonitoringRows.length > 0 && deliveryMonitoringSeries.length > 0 ? (
                  <>
                    <div className="overview-delivery-monitoring__chart">
                      <svg
                        viewBox={`0 0 ${DELIVERY_MONITORING_CHART_WIDTH} ${DELIVERY_MONITORING_CHART_HEIGHT}`}
                        preserveAspectRatio="none"
                        role="img"
                        aria-label="本轮投放监测趋势"
                        onPointerMove={handleDeliveryMonitoringChartPointerMove}
                        onPointerLeave={() => setDeliveryMonitoringHover(null)}
                        onClick={handleDeliveryMonitoringChartClick}
                      >
                        {[0, 1, 2, 3, 4].map((lineIndex) => (
                          <line
                            key={lineIndex}
                            x1={0}
                            x2={DELIVERY_MONITORING_CHART_WIDTH}
                            y1={
                              (lineIndex / 4) * DELIVERY_MONITORING_CHART_HEIGHT
                            }
                            y2={
                              (lineIndex / 4) * DELIVERY_MONITORING_CHART_HEIGHT
                            }
                            className="overview-delivery-monitoring__chart-grid-line"
                          />
                        ))}
                        {deliveryMonitoringSeries.map((series) => (
                          <path
                            key={series.key}
                            d={series.path}
                            fill="none"
                            stroke={series.color}
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            vectorEffect="non-scaling-stroke"
                          />
                        ))}
                        {effectiveDeliveryMonitoringHover ? (
                          <>
                            <line
                              x1={
                                deliveryMonitoringRows.length === 1
                                  ? DELIVERY_MONITORING_CHART_WIDTH / 2
                                  : (
                                      effectiveDeliveryMonitoringHover.index
                                      / (deliveryMonitoringRows.length - 1)
                                    ) * DELIVERY_MONITORING_CHART_WIDTH
                              }
                              x2={
                                deliveryMonitoringRows.length === 1
                                  ? DELIVERY_MONITORING_CHART_WIDTH / 2
                                  : (
                                      effectiveDeliveryMonitoringHover.index
                                      / (deliveryMonitoringRows.length - 1)
                                    ) * DELIVERY_MONITORING_CHART_WIDTH
                              }
                              y1={0}
                              y2={DELIVERY_MONITORING_CHART_HEIGHT}
                              className="overview-delivery-monitoring__chart-hover-line"
                            />
                            {deliveryMonitoringSeries.map((series) => {
                              const point = series.points[
                                effectiveDeliveryMonitoringHover.index
                              ]
                              if (!point) {
                                return null
                              }

                              return (
                                <circle
                                  key={series.key}
                                  cx={point.x}
                                  cy={point.y}
                                  r={4.5}
                                  fill={series.color}
                                  className="overview-delivery-monitoring__chart-hover-point"
                                />
                              )
                            })}
                          </>
                        ) : null}
                      </svg>
                      {deliveryMonitoringHoverRow ? (
                        <div
                          className="overview-delivery-monitoring__tooltip"
                          style={{ left: `${deliveryMonitoringTooltipLeft}%` }}
                        >
                          <strong className="overview-delivery-monitoring__tooltip-date">
                            {formatDate(deliveryMonitoringHoverRow.date)}
                          </strong>
                          <div className="overview-delivery-monitoring__tooltip-list">
                            {deliveryMonitoringSeries.map((series) => (
                              <div
                                key={series.key}
                                className="overview-delivery-monitoring__tooltip-row"
                              >
                                <span
                                  className="overview-delivery-monitoring__legend-dot"
                                  style={{ backgroundColor: series.color }}
                                />
                                <span>{series.label}</span>
                                <strong>
                                  {formatHistoricalValue(
                                    deliveryMonitoringHoverRow[series.key],
                                    series.type,
                                  )}
                                </strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                      <div className="overview-delivery-monitoring__chart-labels">
                        <span>{formatDate(deliveryMonitoringRows[0]?.date)}</span>
                        <span>
                          {formatDate(
                            deliveryMonitoringRows[deliveryMonitoringRows.length - 1]?.date,
                          )}
                        </span>
                      </div>
                    </div>

                  </>
                ) : (
                  <div className="overview-delivery-monitoring__empty-chart">
                    <p>
                      {deliveryMonitoringRows.length > 0
                        ? '请选择至少一张下方卡片。'
                        : '暂无本轮投放趋势数据。'}
                    </p>
                  </div>
                )}
                {selectedDeliveryMonitoringPlanDate ? (
                  <div className="overview-delivery-monitoring__plan-detail">
                    <div className="overview-delivery-monitoring__plan-detail-header">
                      <div>
                        <h4>当日计划明细</h4>
                        <p>{formatDate(selectedDeliveryMonitoringPlanDate)} 包含当前素材的计划情况</p>
                      </div>
                      {deliveryMonitoringPlanDetailLoading ? (
                        <span>加载中</span>
                      ) : null}
                    </div>

                    {deliveryMonitoringPlanDetail ? (
                      <>
                        <div className="overview-delivery-monitoring__plan-summary">
                          <div>
                            <span>日期</span>
                            <strong>{formatDate(deliveryMonitoringPlanDetail.date)}</strong>
                          </div>
                          <div>
                            <span>当日总消费</span>
                            <strong>
                              {formatHistoricalValue(
                                deliveryMonitoringPlanDetail.summary.spend,
                                'currency',
                              )}
                            </strong>
                          </div>
                          <div>
                            <span>较前日消费变化</span>
                            <strong>
                              {formatSignedCurrencyChange(
                                deliveryMonitoringPlanDetail.summary.spendChange,
                              )}
                            </strong>
                          </div>
                          <div>
                            <span>关联计划总数</span>
                            <strong>{formatInteger(deliveryMonitoringPlanDetail.summary.planCount)}</strong>
                          </div>
                          <div>
                            <span>在投计划数</span>
                            <strong>{formatInteger(deliveryMonitoringPlanDetail.summary.activePlanCount)}</strong>
                          </div>
                          <div>
                            <span>无消费计划数</span>
                            <strong>{formatInteger(deliveryMonitoringPlanDetail.summary.inactivePlanCount)}</strong>
                          </div>
                        </div>
                      </>
                    ) : null}

                    {deliveryMonitoringPlanDetailLoading ? (
                      <div className="overview-delivery-monitoring__plan-state">
                        <p>正在加载当日计划明细...</p>
                      </div>
                    ) : deliveryMonitoringPlanDetailErrorMessage ? (
                      <div className="overview-delivery-monitoring__plan-state is-error">
                        <p>{deliveryMonitoringPlanDetailErrorMessage}</p>
                        <button
                          type="button"
                          className="overview-link-button"
                          onClick={() => {
                            setDeliveryMonitoringPlanDetailReloadKey((current) => current + 1)
                          }}
                        >
                          重新加载
                        </button>
                      </div>
                    ) : deliveryMonitoringPlanDetail
                      && deliveryMonitoringPlanDetail.plans.length > 0 ? (
                      <div className="overview-modal__table-wrap overview-delivery-monitoring__plan-table-wrap">
                        <table className="overview-detail-table overview-detail-table--compact">
                          <thead>
                            <tr>
                              <th>计划名称</th>
                              <th className="is-right">当日消费</th>
                              <th className="is-right">曝光</th>
                              <th className="is-right">千爆成本</th>
                              <th className="is-right">点击率</th>
                              <th className="is-right">私信进线</th>
                              <th className="is-right">私信开口</th>
                              <th className="is-right">私信留资</th>
                              <th className="is-right">新客留资</th>
                              <th className="is-right">重单线索</th>
                              <th className="is-right">无效留资</th>
                              <th className="is-right">有效留资</th>
                              <th className="is-right">开口成本</th>
                              <th className="is-right">留资成本</th>
                              <th className="is-right">有效成本</th>
                            </tr>
                          </thead>
                          <tbody>
                            {deliveryMonitoringPlanDetail.plans.map((plan, index) => (
                              <tr key={`${plan.planId || plan.planName}-${index}`}>
                                <td>
                                  <strong className="overview-delivery-monitoring__plan-name">
                                    {formatText(plan.planName)}
                                  </strong>
                                  <span className="overview-table__secondary">
                                    ID：{formatText(plan.planId)}
                                  </span>
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.spend, 'currency')}
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.impressions, 'count')}
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.cpm, 'currency')}
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.ctr, 'percent')}
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.messageEntry, 'count')}
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.messageOpen, 'count')}
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.messageLead, 'count')}
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.newLead, 'count')}
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.oldLead, 'count')}
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.invalidLead, 'count')}
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.validLead, 'count')}
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.costPerOpen, 'currency')}
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.costPerMessageLead, 'currency')}
                                </td>
                                <td className="is-right">
                                  {formatHistoricalValue(plan.costPerValidLead, 'currency')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : deliveryMonitoringPlanDetail ? (
                      <div className="overview-delivery-monitoring__plan-state">
                        <p>当日未找到包含该素材的计划记录。</p>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>
      </section>
    </section>
  )
}

export default OverviewDetailDrawer

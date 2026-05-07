import { useMemo, useState, type ReactNode } from 'react'
import OverviewStatusBadge from '../../overview/components/OverviewStatusBadge'
import {
  getStatusTone,
  getTagTone,
} from '../../overview/components/overviewStatusTone'
import type {
  OverviewDeliveryMonitoringTrendPoint,
  OverviewFilters,
  OverviewHistoricalMetricValue,
  OverviewHistoricalSummary,
  OverviewMaterialDetail,
  OverviewMaterialRecord,
} from '../../overview/types'
import {
  formatCurrency,
  formatDate,
  formatInteger,
  formatPercent,
  formatRatio,
  formatScore,
  formatText,
  formatTotalScore,
} from '../../overview/utils/format'

type HistoricalValueType = 'count' | 'currency' | 'percent' | 'ratio' | 'text'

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

type MaterialLibraryPerformanceGranularity = 'day' | 'week' | 'month'

type MaterialLibraryPerformanceMetricKey =
  | 'spend'
  | 'cpm'
  | 'threeSecondRate'
  | 'completePlayRate'
  | 'ctr'
  | 'messageOpen'
  | 'messageLead'
  | 'newLead'
  | 'validLead'
  | 'duplicateLead'
  | 'invalidLead'
  | 'profileCreate'
  | 'costPerLead'
  | 'profileCost'

type MaterialLibraryPerformanceMetricConfig = {
  key: MaterialLibraryPerformanceMetricKey
  label: string
  type: HistoricalValueType
  summaryKey: keyof OverviewHistoricalSummary
}

type MaterialLibraryPerformancePeriod = {
  key: string
  label: string
  startDate: string
  endDate: string
  totalDays: number
  activeDays: number
  summary: OverviewHistoricalSummary
}

type MaterialLibraryPerformanceGranularityOption = {
  key: MaterialLibraryPerformanceGranularity
  label: string
  unitLabel: string
}

interface MaterialLibraryDetailDrawerProps {
  filters: OverviewFilters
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
  renderSidebarItemExtra?: (material: OverviewMaterialRecord) => ReactNode
  renderDetailMetaItems?: (
    materialPreview: OverviewMaterialRecord | null,
    material: OverviewMaterialDetail | null,
  ) => ReactNode
  renderDetailHeaderSupplement?: (
    materialPreview: OverviewMaterialRecord | null,
    material: OverviewMaterialDetail | null,
  ) => ReactNode
}

const NATURAL_DAY_IN_MS = 24 * 60 * 60 * 1000
const MATERIAL_LIBRARY_PERFORMANCE_PAGE_SIZE = 15
const EMPTY_DELIVERY_MONITORING_TREND: OverviewDeliveryMonitoringTrendPoint[] = []

const MATERIAL_LIBRARY_PERFORMANCE_GRANULARITY_OPTIONS: MaterialLibraryPerformanceGranularityOption[] = [
  { key: 'day', label: '按天', unitLabel: '日' },
  { key: 'week', label: '按周', unitLabel: '周' },
  { key: 'month', label: '按月', unitLabel: '月' },
]

const MATERIAL_LIBRARY_PERFORMANCE_METRICS: MaterialLibraryPerformanceMetricConfig[] = [
  { key: 'spend', label: '消费', type: 'currency', summaryKey: 'spend' },
  { key: 'cpm', label: '千爆成本', type: 'currency', summaryKey: 'cpm' },
  { key: 'threeSecondRate', label: '3秒停留率', type: 'percent', summaryKey: 'threeSecondRate' },
  { key: 'completePlayRate', label: '完播率', type: 'percent', summaryKey: 'completePlayRate' },
  { key: 'ctr', label: '点击率', type: 'percent', summaryKey: 'ctr' },
  { key: 'messageOpen', label: '私信开口', type: 'count', summaryKey: 'messageOpen' },
  { key: 'messageLead', label: '私信留资', type: 'count', summaryKey: 'messageLead' },
  { key: 'newLead', label: '新客线索', type: 'count', summaryKey: 'newLead' },
  { key: 'validLead', label: '有效线索', type: 'count', summaryKey: 'validLead' },
  { key: 'duplicateLead', label: '重单线索', type: 'count', summaryKey: 'duplicateLead' },
  { key: 'invalidLead', label: '无效线索', type: 'count', summaryKey: 'invalidLead' },
  { key: 'profileCreate', label: '建档', type: 'count', summaryKey: 'profileCreate' },
  { key: 'costPerLead', label: '留资成本', type: 'currency', summaryKey: 'costPerLead' },
  { key: 'profileCost', label: '建档成本', type: 'currency', summaryKey: 'profileCost' },
]

const HISTORICAL_CHAIN_MODULES: HistoricalChainModuleConfig[] = [
  {
    key: 'spend',
    title: '花费',
    primary: { key: 'spend', label: '花费', type: 'currency', summaryKey: 'spend' },
    auxiliary: [
      {
        key: 'avgDailySpend',
        label: '日均消耗',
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

function getHistoricalNumber(value: OverviewHistoricalMetricValue | undefined) {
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
  if (type === 'text') {
    return formatText(typeof value === 'string' ? value : null)
  }

  const numericValue = getHistoricalNumber(typeof value === 'number' ? value : null)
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

function getHistoricalFieldValue(
  material: OverviewMaterialDetail,
  field: HistoricalFieldConfig,
) {
  if (field.summaryKey) {
    return material.historicalSummary[field.summaryKey]
  }

  return field.getValue?.(material) ?? null
}

function normalizeDeliveryMonitoringDate(value: string | null | undefined) {
  return value ? value.slice(0, 10) : ''
}

function parseDeliveryMonitoringDate(value: string | null | undefined) {
  const normalizedValue = normalizeDeliveryMonitoringDate(value)
  const [year, month, day] = normalizedValue.split('-').map((item) => Number(item))

  if (!year || !month || !day) {
    return null
  }

  return new Date(Date.UTC(year, month - 1, day))
}

function formatDeliveryMonitoringDate(value: Date) {
  return value.toISOString().slice(0, 10)
}

function addDaysToDeliveryMonitoringDate(value: string, amount: number) {
  const parsedDate = parseDeliveryMonitoringDate(value)
  if (!parsedDate) {
    return ''
  }

  parsedDate.setUTCDate(parsedDate.getUTCDate() + amount)
  return formatDeliveryMonitoringDate(parsedDate)
}

function getDeliveryMonitoringWeekStart(value: string) {
  const parsedDate = parseDeliveryMonitoringDate(value)
  if (!parsedDate) {
    return ''
  }

  const weekOffset = (parsedDate.getUTCDay() + 6) % 7
  parsedDate.setUTCDate(parsedDate.getUTCDate() - weekOffset)
  return formatDeliveryMonitoringDate(parsedDate)
}

function getEarliestDeliveryMonitoringTrendDate(rows: OverviewDeliveryMonitoringTrendPoint[]) {
  for (let index = 0; index < rows.length; index += 1) {
    const rowDate = normalizeDeliveryMonitoringDate(rows[index]?.date)
    if (rowDate) {
      return rowDate
    }
  }

  return ''
}

function getLatestDeliveryMonitoringTrendDate(rows: OverviewDeliveryMonitoringTrendPoint[]) {
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const rowDate = normalizeDeliveryMonitoringDate(rows[index]?.date)
    if (rowDate) {
      return rowDate
    }
  }

  return ''
}

function hasDeliveryMonitoringActivity(row: OverviewDeliveryMonitoringTrendPoint) {
  return [
    row.spend,
    row.impressions,
    row.clicks,
    row.messageLead,
    row.validLead,
    row.totalDeal,
    row.totalRevenue,
  ].some((value) => (getHistoricalNumber(value) ?? 0) > 0)
}

function createEmptyDeliveryMonitoringRow(
  date: string,
  templateRow: OverviewDeliveryMonitoringTrendPoint | null,
) {
  if (!templateRow) {
    return { date } as OverviewDeliveryMonitoringTrendPoint
  }

  const nextRow: Record<string, number | string | null> = {}
  Object.keys(templateRow).forEach((key) => {
    nextRow[key] = key === 'date' ? date : 0
  })

  nextRow.date = date
  return nextRow as unknown as OverviewDeliveryMonitoringTrendPoint
}

function fillMissingDeliveryMonitoringDates(
  rows: OverviewDeliveryMonitoringTrendPoint[],
  startDate: string,
  endDate: string,
) {
  const normalizedStartDate = normalizeDeliveryMonitoringDate(startDate)
  const normalizedEndDate = normalizeDeliveryMonitoringDate(endDate)

  if (!normalizedStartDate || !normalizedEndDate || normalizedStartDate > normalizedEndDate) {
    return rows
  }

  const rowMap = new Map<string, OverviewDeliveryMonitoringTrendPoint>()
  rows.forEach((row) => {
    const rowDate = normalizeDeliveryMonitoringDate(row.date)
    if (!rowDate || rowMap.has(rowDate)) {
      return
    }

    rowMap.set(rowDate, { ...row, date: rowDate })
  })

  const templateRow = rows[0] ?? null
  const filledRows: OverviewDeliveryMonitoringTrendPoint[] = []
  let currentDate = normalizedStartDate

  while (currentDate && currentDate <= normalizedEndDate) {
    filledRows.push(
      rowMap.get(currentDate)
      ?? createEmptyDeliveryMonitoringRow(currentDate, templateRow),
    )

    if (currentDate === normalizedEndDate) {
      break
    }

    const nextDate = addDaysToDeliveryMonitoringDate(currentDate, 1)
    if (!nextDate || nextDate === currentDate) {
      break
    }

    currentDate = nextDate
  }

  return filledRows
}

function sumDeliveryMonitoringRows(
  rows: OverviewDeliveryMonitoringTrendPoint[],
  key: Exclude<keyof OverviewDeliveryMonitoringTrendPoint, 'date'>,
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
  const totalLead = (formSubmit ?? 0) + (groupBuyingLead ?? 0) + (messageLead ?? 0) + (phone400 ?? 0)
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

function formatMaterialLibraryPerformancePeriodLabel(
  granularity: MaterialLibraryPerformanceGranularity,
  periodKey: string,
  startDate: string,
  endDate: string,
) {
  if (granularity === 'month') {
    const [year, month] = periodKey.split('-')
    if (!year || !month) {
      return '--'
    }

    return `${year}年${Number(month)}月`
  }

  if (granularity === 'week') {
    return `${formatDate(startDate)} - ${formatDate(endDate)}`
  }

  return formatDate(startDate)
}

function aggregateMaterialLibraryPerformancePeriods(
  rows: OverviewDeliveryMonitoringTrendPoint[],
  granularity: MaterialLibraryPerformanceGranularity,
) {
  const periodMap = new Map<string, {
    key: string
    startDate: string
    endDate: string
    rows: OverviewDeliveryMonitoringTrendPoint[]
  }>()

  rows.forEach((row) => {
    const rowDate = normalizeDeliveryMonitoringDate(row.date)
    if (!rowDate) {
      return
    }

    const periodKey =
      granularity === 'month'
        ? rowDate.slice(0, 7)
        : granularity === 'week'
          ? getDeliveryMonitoringWeekStart(rowDate)
          : rowDate

    const currentBucket = periodMap.get(periodKey)

    if (currentBucket) {
      currentBucket.rows.push(row)
      currentBucket.endDate = rowDate
      return
    }

    periodMap.set(periodKey, {
      key: periodKey,
      startDate: rowDate,
      endDate: rowDate,
      rows: [row],
    })
  })

  return Array.from(periodMap.values())
    .sort((left, right) => left.startDate.localeCompare(right.startDate))
    .map((bucket) => ({
      key: bucket.key,
      label: formatMaterialLibraryPerformancePeriodLabel(
        granularity,
        bucket.key,
        bucket.startDate,
        bucket.endDate,
      ),
      startDate: bucket.startDate,
      endDate: bucket.endDate,
      totalDays: bucket.rows.length,
      activeDays: bucket.rows.filter((row) => hasDeliveryMonitoringActivity(row)).length,
      summary: buildDeliveryMonitoringHistoricalSummary(bucket.rows),
    }))
}

function getMaterialLibraryPerformanceMetricValue(
  period: MaterialLibraryPerformancePeriod | null | undefined,
  metric: MaterialLibraryPerformanceMetricConfig,
) {
  if (!period) {
    return null
  }

  return getHistoricalNumber(period.summary[metric.summaryKey] as OverviewHistoricalMetricValue)
}

function formatDetailMetaCount(value: number | null | undefined, unit: string) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  return `${formatInteger(value)} ${unit}`
}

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

function formatExistenceDays(
  firstOnlineDate: string | null | undefined,
  lastOnlineDate: string | null | undefined,
) {
  const firstDate = parseNaturalDate(firstOnlineDate)
  const lastDate = parseNaturalDate(lastOnlineDate)

  if (!firstDate || !lastDate) {
    return '--'
  }

  const startDate = firstDate.getTime() <= lastDate.getTime() ? firstDate : lastDate
  const endDate = firstDate.getTime() <= lastDate.getTime() ? lastDate : firstDate
  const dayCount = Math.floor((endDate.getTime() - startDate.getTime()) / NATURAL_DAY_IN_MS) + 1

  return `${formatInteger(dayCount)} 天`
}

export default function MaterialLibraryDetailDrawer({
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
  renderSidebarItemExtra,
  renderDetailMetaItems,
  renderDetailHeaderSupplement,
}: MaterialLibraryDetailDrawerProps) {
  const [performanceGranularity, setPerformanceGranularity] =
    useState<MaterialLibraryPerformanceGranularity>('week')
  const [performancePageState, setPerformancePageState] = useState<{
    scopeKey: string
    page: number
  }>({
    scopeKey: '',
    page: 1,
  })

  const displayMaterial = material ?? materialPreview
  const startRow = totalRows === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const endRow = totalRows === 0 ? 0 : Math.min(currentPage * pageSize, totalRows)
  const selectedMaterialName = formatText(displayMaterial?.primaryMaterialName)

  const detailMetaItems = [
    {
      label: '类型',
      value: formatText(material?.manualType),
    },
    {
      label: '内容',
      value: formatText(material?.copywriterName),
    },
    {
      label: '剪辑',
      value: formatText(material?.editorName),
    },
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

  const deliveryMonitoringTrend =
    material?.deliveryMonitoring.trend ?? EMPTY_DELIVERY_MONITORING_TREND
  const firstDeliveryDate = normalizeDeliveryMonitoringDate(material?.deliveryMonitoring.firstDeliveryDate)
    || getEarliestDeliveryMonitoringTrendDate(deliveryMonitoringTrend)
  const latestDeliveryDate = normalizeDeliveryMonitoringDate(material?.deliveryMonitoring.latestDeliveryDate)
    || getLatestDeliveryMonitoringTrendDate(deliveryMonitoringTrend)
  const filledPerformanceRows = useMemo(
    () => fillMissingDeliveryMonitoringDates(
      deliveryMonitoringTrend,
      firstDeliveryDate,
      latestDeliveryDate,
    ),
    [deliveryMonitoringTrend, firstDeliveryDate, latestDeliveryDate],
  )
  const performancePeriods = useMemo(
    () => aggregateMaterialLibraryPerformancePeriods(
      filledPerformanceRows,
      performanceGranularity,
    ),
    [filledPerformanceRows, performanceGranularity],
  )
  const performanceHasData = useMemo(
    () => performancePeriods.some((period) => (
      MATERIAL_LIBRARY_PERFORMANCE_METRICS.some((metric) => (
        getMaterialLibraryPerformanceMetricValue(period, metric) !== null
      ))
    )),
    [performancePeriods],
  )
  const orderedPerformancePeriods = useMemo(
    () => [...performancePeriods].reverse(),
    [performancePeriods],
  )
  const performanceScopeKey =
    `${selectedCanonicalMaterialName ?? ''}::${performanceGranularity}`
  const performancePageCount = Math.max(
    1,
    Math.ceil(orderedPerformancePeriods.length / MATERIAL_LIBRARY_PERFORMANCE_PAGE_SIZE),
  )
  const performancePage = Math.min(
    Math.max(
      performancePageState.scopeKey === performanceScopeKey
        ? performancePageState.page
        : 1,
      1,
    ),
    performancePageCount,
  )
  const performancePageStartIndex = (performancePage - 1) * MATERIAL_LIBRARY_PERFORMANCE_PAGE_SIZE
  const paginatedPerformancePeriods = orderedPerformancePeriods.slice(
    performancePageStartIndex,
    performancePageStartIndex + MATERIAL_LIBRARY_PERFORMANCE_PAGE_SIZE,
  )

  function updatePerformancePage(updater: (currentPage: number) => number) {
    setPerformancePageState((current) => {
      const currentPage = Math.min(
        Math.max(current.scopeKey === performanceScopeKey ? current.page : 1, 1),
        performancePageCount,
      )
      return {
        scopeKey: performanceScopeKey,
        page: updater(currentPage),
      }
    })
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
                  selectedCanonicalMaterialName === item.canonicalMaterialName ? 'is-active' : '',
                  item.finalScore !== null && item.finalScore < 60 ? 'is-high-risk' : '',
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
                    <OverviewStatusBadge label={item.status} tone={getStatusTone(item.status)} />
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

                {renderSidebarItemExtra ? renderSidebarItemExtra(item) : null}
              </button>
            ))}
          </div>
        </div>

        <div className="overview-workbench__sidebar-footer">
          <p className="overview-pagination__summary">
            当前显示 {formatInteger(startRow)} - {formatInteger(endRow)} / {formatInteger(totalRows)}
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
            {renderDetailMetaItems
              ? renderDetailMetaItems(materialPreview, material)
              : detailMetaItems.map((item) => (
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
          {renderDetailHeaderSupplement
            ? renderDetailHeaderSupplement(materialPreview, material)
            : null}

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
                  <div key={module.key} className="overview-history-summary__chain-module">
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

                    <div
                      className={[
                        'overview-history-summary__chain-aux-list',
                        module.auxiliary.length > 2 ? 'is-dense' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      {module.auxiliary.map((field) => (
                        <div key={field.key} className="overview-history-summary__chain-aux">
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
            <section className="overview-modal__section material-library-performance-section">
              <div className="material-library-performance-section__switches material-library-performance-section__switches--compact">
                <div className="material-library-performance-section__segmented">
                  {MATERIAL_LIBRARY_PERFORMANCE_GRANULARITY_OPTIONS.map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      className={[
                        'material-library-performance-section__segmented-button',
                        performanceGranularity === option.key ? 'is-active' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => setPerformanceGranularity(option.key)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {performancePeriods.length > 0 && performanceHasData ? (
                <div className="material-library-performance-section__body">
                  <div className="overview-modal__table-wrap material-library-performance-section__table-wrap">
                    <table className="overview-detail-table overview-detail-table--compact">
                      <thead>
                        <tr>
                          <th>周期</th>
                          {MATERIAL_LIBRARY_PERFORMANCE_METRICS.map((metric) => (
                            <th key={metric.key} className="is-right">
                              {metric.label}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {paginatedPerformancePeriods.map((period) => (
                          <tr key={period.key}>
                            <td>
                              <strong>{period.label}</strong>
                            </td>
                            {MATERIAL_LIBRARY_PERFORMANCE_METRICS.map((metric) => (
                              <td key={metric.key} className="is-right">
                                {formatHistoricalValue(
                                  getMaterialLibraryPerformanceMetricValue(period, metric),
                                  metric.type,
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {performancePageCount > 1 ? (
                    <div className="material-library-pagination material-library-performance-section__pagination">
                      <span className="material-library-pagination__meta">
                        显示 {formatInteger(performancePageStartIndex + 1)} - {formatInteger(
                          Math.min(
                            performancePageStartIndex + MATERIAL_LIBRARY_PERFORMANCE_PAGE_SIZE,
                            orderedPerformancePeriods.length,
                          ),
                        )} / {formatInteger(orderedPerformancePeriods.length)}
                      </span>

                      <button
                        type="button"
                        className="overview-link-button"
                        onClick={() => updatePerformancePage((current) => Math.max(1, current - 1))}
                        disabled={performancePage <= 1}
                      >
                        上一页
                      </button>

                      <span className="material-library-pagination__page">
                        {formatInteger(performancePage)} / {formatInteger(performancePageCount)}
                      </span>

                      <button
                        type="button"
                        className="overview-link-button"
                        onClick={() => updatePerformancePage((current) => Math.min(performancePageCount, current + 1))}
                        disabled={performancePage >= performancePageCount}
                      >
                        下一页
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="overview-modal__detail-state">
                  <p className="overview-modal__hint">暂无可展示的素材趋势数据。</p>
                </div>
              )}
            </section>
          ) : null}
        </div>
      </section>
    </section>
  )
}

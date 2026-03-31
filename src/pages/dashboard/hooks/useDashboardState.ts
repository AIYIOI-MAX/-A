import { useMemo, useState } from 'react'
import {
  DASHBOARD_DEFAULT_METRIC_KEYS,
  DASHBOARD_MAX_METRICS,
  DASHBOARD_MIN_METRICS,
} from '../constants'
import {
  dashboardClampMetricSelection,
} from '../utils/dashboardMetric'
import {
  dashboardGetMockDetailData,
  dashboardGetMockSummaryData,
} from '../data/mock'
import type {
  DashboardComparePeriodState,
  DashboardDateRange,
  DashboardMetricKey,
} from '../types'

function dashboardGetTodayString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dashboardGetMonthStartString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}-01`
}

function dashboardGetCurrentMonthValue(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

export function useDashboardState() {
  const [selectedType, setSelectedType] = useState('all')
  const [selectedModule, setSelectedModule] = useState('all')
  const [dateRange, setDateRange] = useState<DashboardDateRange>({
    quickValue: 'thisMonth',
    startDate: dashboardGetMonthStartString(),
    endDate: dashboardGetTodayString(),
  })

  const [selectedSummaryMetrics, setSelectedSummaryMetrics] = useState<
    DashboardMetricKey[]
  >(DASHBOARD_DEFAULT_METRIC_KEYS)

  const [selectedDetailMetrics, setSelectedDetailMetrics] = useState<
    DashboardMetricKey[]
  >(DASHBOARD_DEFAULT_METRIC_KEYS)

  const [comparePeriod, setComparePeriod] = useState<DashboardComparePeriodState>(
    {
      mode: 'month',
      monthValue: dashboardGetCurrentMonthValue(),
      customStartDate: '',
      customEndDate: '',
    },
  )

  const [expandedTypeKey, setExpandedTypeKey] = useState<string | null>(null)

  const summaryCards = useMemo(() => {
    return dashboardGetMockSummaryData(
      selectedSummaryMetrics,
      selectedType,
      selectedModule,
    )
  }, [selectedModule, selectedSummaryMetrics, selectedType])

  const detailBlocks = useMemo(() => {
    return dashboardGetMockDetailData()
  }, [dateRange, comparePeriod, selectedDetailMetrics])

  function handleTypeChange(nextType: string) {
    setSelectedType(nextType)
    setSelectedModule('all')
  }

  function handleModuleChange(nextModule: string) {
    setSelectedModule(nextModule)
  }

  function handleDateRangeChange(nextRange: DashboardDateRange) {
    setDateRange(nextRange)
    setExpandedTypeKey(null)
  }

  function handleSummaryMetricsChange(nextMetrics: DashboardMetricKey[]) {
    const clamped = dashboardClampMetricSelection(
      nextMetrics,
      DASHBOARD_MIN_METRICS,
      DASHBOARD_MAX_METRICS,
    )
    if (clamped.length >= DASHBOARD_MIN_METRICS) {
      setSelectedSummaryMetrics(clamped)
    }
  }

  function handleDetailMetricsChange(nextMetrics: DashboardMetricKey[]) {
    const clamped = dashboardClampMetricSelection(
      nextMetrics,
      DASHBOARD_MIN_METRICS,
      DASHBOARD_MAX_METRICS,
    )
    if (clamped.length >= DASHBOARD_MIN_METRICS) {
      setSelectedDetailMetrics(clamped)
      setExpandedTypeKey(null)
    }
  }

  function handleComparePeriodChange(nextComparePeriod: DashboardComparePeriodState) {
    setComparePeriod(nextComparePeriod)
    setExpandedTypeKey(null)
  }

  function handleToggleType(typeKey: string) {
    setExpandedTypeKey((prev) => (prev === typeKey ? null : typeKey))
  }

  return {
    selectedType,
    selectedModule,
    dateRange,
    selectedSummaryMetrics,
    selectedDetailMetrics,
    comparePeriod,
    expandedTypeKey,
    summaryCards,
    detailBlocks,
    handleTypeChange,
    handleModuleChange,
    handleDateRangeChange,
    handleSummaryMetricsChange,
    handleDetailMetricsChange,
    handleComparePeriodChange,
    handleToggleType,
  }
}
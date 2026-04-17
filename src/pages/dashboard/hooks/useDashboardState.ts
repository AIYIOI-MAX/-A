import { useEffect, useMemo, useState } from 'react'
import {
  DASHBOARD_DEFAULT_METRIC_KEYS,
  DASHBOARD_EMPTY_TYPE_OPTIONS,
  DASHBOARD_MAX_METRICS,
  DASHBOARD_MIN_METRICS,
} from '../constants'
import {
  fetchDashboardDetail,
  fetchDashboardMeta,
  fetchDashboardSummary,
} from '../services/api'
import { dashboardClampMetricSelection } from '../utils/dashboardMetric'
import type {
  DashboardApiMode,
  DashboardComparePeriodState,
  DashboardDateRange,
  DashboardDbCheck,
  DashboardDetailTypeBlock,
  DashboardMetricKey,
  DashboardSummaryCardData,
  DashboardTypeOption,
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

function dashboardGetPreviousMonthValue(): string {
  const now = new Date()
  const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const year = previousMonth.getFullYear()
  const month = String(previousMonth.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

function dashboardGetErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message
  }
  return '数据请求失败，请检查后端接口或数据库连接。'
}

export function useDashboardState() {
  const [selectedType, setSelectedType] = useState('all')
  const [selectedModule, setSelectedModule] = useState('all')
  const [typeOptions, setTypeOptions] = useState<DashboardTypeOption[]>(
    DASHBOARD_EMPTY_TYPE_OPTIONS,
  )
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
  const [comparePeriod, setComparePeriod] = useState<DashboardComparePeriodState>({
    mode: 'previous_period',
    monthValue: dashboardGetPreviousMonthValue(),
    customStartDate: '',
    customEndDate: '',
  })

  const [expandedTypeKey, setExpandedTypeKey] = useState<string | null>(null)
  const [summaryCards, setSummaryCards] = useState<DashboardSummaryCardData[]>([])
  const [detailBlocks, setDetailBlocks] = useState<DashboardDetailTypeBlock[]>([])
  const [metaLoading, setMetaLoading] = useState(false)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [metaError, setMetaError] = useState('')
  const [summaryError, setSummaryError] = useState('')
  const [detailError, setDetailError] = useState('')
  const [apiMode, setApiMode] = useState<DashboardApiMode>('live')
  const [dbCheck, setDbCheck] = useState<DashboardDbCheck | null>(null)
  const [metaReady, setMetaReady] = useState(false)

  const activeTypeOption = useMemo(() => {
    return typeOptions.find((item) => item.value === selectedType) ?? typeOptions[0]
  }, [selectedType, typeOptions])

  const errorMessage = useMemo(() => {
    return [metaError, summaryError, detailError].filter(Boolean).join('；')
  }, [detailError, metaError, summaryError])

  useEffect(() => {
    let active = true
    setMetaLoading(true)
    setMetaError('')

    async function loadMeta() {
      try {
        const result = await fetchDashboardMeta(dateRange)

        if (!active) {
          return
        }

        setTypeOptions(
          result.payload.typeOptions.length > 0
            ? result.payload.typeOptions
            : DASHBOARD_EMPTY_TYPE_OPTIONS,
        )
        setApiMode(result.payload.apiMode)
        setDbCheck(result.payload.dbCheck)
        setMetaReady(true)
      } catch (error) {
        if (!active) {
          return
        }

        setTypeOptions(DASHBOARD_EMPTY_TYPE_OPTIONS)
        setDbCheck(null)
        setMetaError(dashboardGetErrorMessage(error))
      } finally {
        if (active) {
          setMetaLoading(false)
        }
      }
    }

    loadMeta()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!metaReady) {
      return
    }

    if (selectedType === 'all' && selectedModule !== 'all') {
      setSelectedModule('all')
      return
    }

    const typeOption =
      typeOptions.find((item) => item.value === selectedType) ?? typeOptions[0]

    if (!typeOption) {
      setSelectedType('all')
      setSelectedModule('all')
      return
    }

    if (typeOption.value !== selectedType) {
      setSelectedType(typeOption.value)
      setSelectedModule('all')
      return
    }

    const validModuleValues = new Set(typeOption.modules.map((item) => item.value))
    if (!validModuleValues.has(selectedModule)) {
      setSelectedModule('all')
    }
  }, [metaReady, selectedModule, selectedType, typeOptions])

  useEffect(() => {
    if (!metaReady) {
      return
    }

    let active = true
    setSummaryLoading(true)
    setSummaryError('')

    async function loadSummary() {
      try {
        const result = await fetchDashboardSummary({
          selectedType,
          selectedModule,
          dateRange,
          comparePeriod,
          metrics: selectedSummaryMetrics,
          typeOptions,
        })

        if (!active) {
          return
        }

        setSummaryCards(result.cards)
        setApiMode(result.payload.apiMode)
        setDbCheck(result.payload.dbCheck)
      } catch (error) {
        if (!active) {
          return
        }

        setSummaryError(dashboardGetErrorMessage(error))
        if (summaryCards.length === 0) {
          setSummaryCards([])
        }
      } finally {
        if (active) {
          setSummaryLoading(false)
        }
      }
    }

    loadSummary()

    return () => {
      active = false
    }
  }, [
    comparePeriod,
    dateRange,
    metaReady,
    selectedModule,
    selectedSummaryMetrics,
    selectedType,
    typeOptions,
  ])

  useEffect(() => {
    if (!metaReady) {
      return
    }

    let active = true
    setDetailLoading(true)
    setDetailError('')

    async function loadDetail() {
      try {
        const result = await fetchDashboardDetail({
          selectedType,
          selectedModule,
          dateRange,
          comparePeriod,
          metrics: selectedDetailMetrics,
          typeOptions,
        })

        if (!active) {
          return
        }

        setDetailBlocks(result.blocks)
        if (result.payload.apiMode === 'mock') {
          setApiMode('mock')
        }
        setDbCheck(result.payload.dbCheck)
      } catch (error) {
        if (!active) {
          return
        }

        setDetailError(dashboardGetErrorMessage(error))
        if (detailBlocks.length === 0) {
          setDetailBlocks([])
        }
      } finally {
        if (active) {
          setDetailLoading(false)
        }
      }
    }

    loadDetail()

    return () => {
      active = false
    }
  }, [
    comparePeriod,
    dateRange,
    metaReady,
    selectedDetailMetrics,
    selectedModule,
    selectedType,
    typeOptions,
  ])

  function handleTypeChange(nextType: string) {
    setSelectedType(nextType)
    setSelectedModule('all')
  }

  function handleModuleChange(nextModule: string) {
    setSelectedModule(selectedType === 'all' ? 'all' : nextModule)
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
    if (nextComparePeriod.mode === 'previous_period') {
      setComparePeriod({
        ...nextComparePeriod,
        customStartDate: '',
        customEndDate: '',
      })
    } else if (nextComparePeriod.mode === 'month') {
      setComparePeriod({
        ...nextComparePeriod,
        customStartDate: '',
        customEndDate: '',
      })
    } else {
      setComparePeriod({
        ...nextComparePeriod,
        monthValue: '',
      })
    }

    setExpandedTypeKey(null)
  }

  function handleToggleType(typeKey: string) {
    setExpandedTypeKey((prev) => (prev === typeKey ? null : typeKey))
  }

  return {
    selectedType,
    selectedModule,
    typeOptions,
    activeTypeOption,
    dateRange,
    selectedSummaryMetrics,
    selectedDetailMetrics,
    comparePeriod,
    expandedTypeKey,
    summaryCards,
    detailBlocks,
    metaLoading,
    summaryLoading,
    detailLoading,
    isLoading: metaLoading || summaryLoading || detailLoading,
    errorMessage,
    apiMode,
    dbCheck,
    handleTypeChange,
    handleModuleChange,
    handleDateRangeChange,
    handleSummaryMetricsChange,
    handleDetailMetricsChange,
    handleComparePeriodChange,
    handleToggleType,
  }
}

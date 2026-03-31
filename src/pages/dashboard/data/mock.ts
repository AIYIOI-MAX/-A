import { DASHBOARD_METRIC_OPTIONS, DASHBOARD_TYPE_OPTIONS } from '../constants'
import type {
  DashboardDetailRowGroup,
  DashboardDetailTypeBlock,
  DashboardMetricKey,
  DashboardMetricValueSet,
  DashboardSummaryCardData,
} from '../types'

function dashboardCreateBaseValue(index: number, seed: number): number {
  const base = 120 + index * 37 + seed * 11
  return base
}

function dashboardBuildMetricMap(seed: number): DashboardMetricValueSet {
  const result: DashboardMetricValueSet = {}

  DASHBOARD_METRIC_OPTIONS.forEach((metric, index) => {
    const base = dashboardCreateBaseValue(index, seed)

    switch (metric.type) {
      case 'currency':
        result[metric.key] = base * 23
        break
      case 'percent':
        result[metric.key] = Number(((base % 37) + 8.5).toFixed(2))
        break
      case 'decimal':
        result[metric.key] = Number((((base % 15) + 8) / 4).toFixed(2))
        break
      case 'number':
      default:
        result[metric.key] = base
        break
    }
  })

  return result
}

function dashboardBuildRowGroup(seed: number): DashboardDetailRowGroup {
  const current = dashboardBuildMetricMap(seed)
  const compare = dashboardBuildMetricMap(seed - 2)

  const diff: DashboardMetricValueSet = {}
  const diffRate: DashboardMetricValueSet = {}

  DASHBOARD_METRIC_OPTIONS.forEach((metric) => {
    const currentValue = current[metric.key] ?? 0
    const compareValue = compare[metric.key] ?? 0
    const currentSafe = Number.isFinite(currentValue) ? currentValue : 0
    const compareSafe = Number.isFinite(compareValue) ? compareValue : 0
    const delta = Number((currentSafe - compareSafe).toFixed(2))
    const rate =
      compareSafe === 0 ? 0 : Number(((delta / compareSafe) * 100).toFixed(2))

    diff[metric.key] = delta
    diffRate[metric.key] = rate
  })

  return {
    current,
    compare,
    diff,
    diffRate,
  }
}

export function dashboardGetMockSummaryData(
  selectedMetrics: DashboardMetricKey[],
  selectedType: string,
  selectedModule: string,
): DashboardSummaryCardData[] {
  const typeSeed =
    selectedType === 'all'
      ? 1
      : DASHBOARD_TYPE_OPTIONS.findIndex((item) => item.value === selectedType) +
        2

  const moduleSeed = selectedModule === 'all' ? 1 : selectedModule.length

  return selectedMetrics.map((metricKey, index) => {
    const rowGroup = dashboardBuildRowGroup(typeSeed + moduleSeed + index)

    return {
      metricKey,
      current: rowGroup.current[metricKey] ?? 0,
      diff: rowGroup.diff[metricKey] ?? 0,
      diffRate: rowGroup.diffRate[metricKey] ?? 0,
    }
  })
}

export function dashboardGetMockDetailData(): DashboardDetailTypeBlock[] {
  return DASHBOARD_TYPE_OPTIONS.filter((item) => item.value !== 'all').map(
    (typeItem, typeIndex) => ({
      typeKey: typeItem.value,
      typeName: typeItem.label,
      summary: dashboardBuildRowGroup(typeIndex + 5),
      modules: typeItem.modules
        .filter((module) => module.value !== 'all')
        .map((module, moduleIndex) => ({
          moduleKey: module.value,
          moduleName: module.label,
          data: dashboardBuildRowGroup(typeIndex * 3 + moduleIndex + 11),
        })),
    }),
  )
}
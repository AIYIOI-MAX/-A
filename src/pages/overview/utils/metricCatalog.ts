import type {
  MaterialColumnKey,
  OverviewBaseColumnKey,
  OverviewMetricKey,
  OverviewMetricOption,
  OverviewMetricScheme,
  TableColumnConfig,
} from '../types'

export const OVERVIEW_DEFAULT_SCHEME_ID = 'default'

export const OVERVIEW_BASE_COLUMNS: TableColumnConfig[] = [
  { key: 'material', label: '素材名称', minWidth: 252 },
  { key: 'launchDate', label: '投放时间', minWidth: 132 },
  { key: 'statusTag', label: '状态 / 标签', minWidth: 118 },
]

export const OVERVIEW_METRIC_OPTIONS: OverviewMetricOption[] = [
  { key: 'spend', label: '花费', group: '基础投放', type: 'currency', minWidth: 104, availability: 'available' },
  { key: 'impressions', label: '曝光', group: '基础投放', type: 'count', minWidth: 96, availability: 'available' },
  { key: 'ctr', label: '点击率', group: '基础投放', type: 'percent', minWidth: 88, availability: 'available' },
  { key: 'conversionRate', label: '转化率', group: '基础投放', type: 'percent', minWidth: 88, availability: 'available' },

  { key: 'messageEntry', label: '点击私信进线', group: '私信承接', type: 'count', minWidth: 122, availability: 'available' },
  { key: 'messageOpen', label: '私信开口', group: '私信承接', type: 'count', minWidth: 100, availability: 'available' },
  { key: 'messageLead', label: '私信留资', group: '私信承接', type: 'count', minWidth: 100, availability: 'available' },
  { key: 'entryRate', label: '进线率', group: '私信承接', type: 'percent', minWidth: 88, availability: 'available' },
  { key: 'openRate', label: '开口率', group: '私信承接', type: 'percent', minWidth: 88, availability: 'available' },
  { key: 'leadRate', label: '留资率', group: '私信承接', type: 'percent', minWidth: 88, availability: 'available' },
  { key: 'addV', label: '加微数量', group: '私信承接', type: 'count', minWidth: 96, availability: 'available' },
  { key: 'addVRate', label: '加V率', group: '私信承接', type: 'percent', minWidth: 88, availability: 'available' },

  { key: 'totalLead', label: '总线索', group: '线索质量', type: 'count', minWidth: 96, availability: 'available' },
  { key: 'newLead', label: '新客线索', group: '线索质量', type: 'count', minWidth: 96, availability: 'available' },
  { key: 'validLead', label: '有效线索', group: '线索质量', type: 'count', minWidth: 96, availability: 'available' },
  { key: 'duplicateLead', label: '线索重单', group: '线索质量', type: 'count', minWidth: 96, availability: 'available' },
  { key: 'invalidLead', label: '无效线索', group: '线索质量', type: 'count', minWidth: 96, availability: 'available' },
  { key: 'validRate', label: '有效率', group: '线索质量', type: 'percent', minWidth: 88, availability: 'available' },
  { key: 'invalidRate', label: '无效率', group: '线索质量', type: 'percent', minWidth: 88, availability: 'available' },
  { key: 'duplicateRate', label: '重单率', group: '线索质量', type: 'percent', minWidth: 88, availability: 'available' },
  { key: 'profileCreate', label: '建档数量', group: '线索质量', type: 'count', minWidth: 96, availability: 'available' },

  { key: 'firstVisit', label: '初诊上门', group: '到院成交', type: 'count', minWidth: 96, availability: 'available' },
  { key: 'firstDeal', label: '初诊成交', group: '到院成交', type: 'count', minWidth: 96, availability: 'available' },
  { key: 'firstRevenue', label: '初诊业绩', group: '到院成交', type: 'currency', minWidth: 104, availability: 'available' },
  { key: 'repeatVisit', label: '复诊上门', group: '到院成交', type: 'count', minWidth: 96, availability: 'available' },
  { key: 'repeatDeal', label: '复诊成交', group: '到院成交', type: 'count', minWidth: 96, availability: 'available' },
  { key: 'repeatRevenue', label: '复诊业绩', group: '到院成交', type: 'currency', minWidth: 104, availability: 'available' },
  { key: 'newRevenue', label: '新客业绩', group: '到院成交', type: 'currency', minWidth: 104, availability: 'available' },
  { key: 'dealUnitPrice', label: '成交客单', group: '到院成交', type: 'currency', minWidth: 104, availability: 'available' },
  { key: 'visitRate', label: '上门率', group: '到院成交', type: 'percent', minWidth: 88, availability: 'available' },
  { key: 'dealRate', label: '成交率', group: '到院成交', type: 'percent', minWidth: 88, availability: 'available' },
  { key: 'roi', label: 'ROI', group: '到院成交', type: 'ratio', minWidth: 90, availability: 'available' },

  { key: 'cpm', label: '千曝成本', group: '成本效率', type: 'currency', minWidth: 94, availability: 'available' },
  { key: 'clickCost', label: '点击成本', group: '成本效率', type: 'currency', minWidth: 94, availability: 'available' },
  { key: 'costPerLead', label: '线索成本', group: '成本效率', type: 'currency', minWidth: 94, availability: 'available' },
  { key: 'costPerValidLead', label: '有效成本', group: '成本效率', type: 'currency', minWidth: 94, availability: 'available' },
  { key: 'profileCost', label: '建档成本', group: '成本效率', type: 'currency', minWidth: 94, availability: 'available' },
  { key: 'costPerAddV', label: '加微成本', group: '成本效率', type: 'currency', minWidth: 94, availability: 'available' },
  { key: 'costPerVisit', label: '上门成本', group: '成本效率', type: 'currency', minWidth: 94, availability: 'available' },
  { key: 'costPerDeal', label: '成交成本', group: '成本效率', type: 'currency', minWidth: 94, availability: 'available' },

  { key: 'play5s', label: '5秒停留', group: '播放互动', type: 'count', minWidth: 92, availability: 'available' },
  { key: 'play50Percent', label: '50%播放', group: '播放互动', type: 'count', minWidth: 98, availability: 'available' },
  { key: 'completePlayRate', label: '完播率', group: '播放互动', type: 'percent', minWidth: 90, availability: 'available' },
  { key: 'threeSecondRate', label: '3秒停留', group: '播放互动', type: 'percent', minWidth: 98, availability: 'available' },
]

export const OVERVIEW_METRIC_GROUP_ORDER = [
  '基础投放',
  '私信承接',
  '线索质量',
  '到院成交',
  '成本效率',
  '播放互动',
] as const

export const OVERVIEW_DEFAULT_METRIC_KEYS: OverviewMetricKey[] = [
  'spend',
  'impressions',
  'messageEntry',
  'messageOpen',
  'messageLead',
  'totalLead',
  'validLead',
  'profileCreate',
  'firstVisit',
  'firstDeal',
  'newRevenue',
  'roi',
]

export const OVERVIEW_DEFAULT_SCHEME: OverviewMetricScheme = {
  id: OVERVIEW_DEFAULT_SCHEME_ID,
  name: '默认模板',
  selectedMetrics: OVERVIEW_DEFAULT_METRIC_KEYS,
  isDefault: true,
  source: 'recommended',
  createdAt: 'system',
  updatedAt: 'system',
}

export const OVERVIEW_METRIC_OPTIONS_BY_KEY: Record<OverviewMetricKey, OverviewMetricOption> =
  Object.fromEntries(
    OVERVIEW_METRIC_OPTIONS.map((item) => [item.key, item]),
  ) as Record<OverviewMetricKey, OverviewMetricOption>

const OVERVIEW_BASE_COLUMN_KEY_SET = new Set<OverviewBaseColumnKey>(
  OVERVIEW_BASE_COLUMNS.map((item) => item.key as OverviewBaseColumnKey),
)
const OVERVIEW_METRIC_KEY_SET = new Set<OverviewMetricKey>(
  OVERVIEW_METRIC_OPTIONS.map((item) => item.key),
)

export function isOverviewMetricKey(value: string): value is OverviewMetricKey {
  return OVERVIEW_METRIC_KEY_SET.has(value as OverviewMetricKey)
}

export function getOverviewMetricOption(key: OverviewMetricKey) {
  return OVERVIEW_METRIC_OPTIONS_BY_KEY[key]
}

export function buildOverviewTableColumns(
  metricKeys: OverviewMetricKey[],
): TableColumnConfig[] {
  return [
    ...OVERVIEW_BASE_COLUMNS,
    ...metricKeys
      .filter((key) => OVERVIEW_METRIC_KEY_SET.has(key))
      .map((key) => {
        const option = getOverviewMetricOption(key)
        return {
          key,
          label: option.label,
          minWidth: option.minWidth,
          align: 'right' as const,
        }
      }),
  ]
}

export function isOverviewBaseColumnKey(value: MaterialColumnKey): value is OverviewBaseColumnKey {
  return OVERVIEW_BASE_COLUMN_KEY_SET.has(value as OverviewBaseColumnKey)
}

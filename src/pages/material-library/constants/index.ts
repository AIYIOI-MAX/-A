import type { MetricScheme, MetricSchemeStorageConfig } from '../../overview/utils/metricSchemeStorage'
import type {
  MaterialLibraryFilters,
  MaterialLibraryMetricKey,
  MaterialLibraryMetricOption,
} from '../types'

export const MATERIAL_LIBRARY_ALL_VALUE = 'all'
export const MATERIAL_LIBRARY_DEFAULT_SCHEME_ID = 'default'
export const MATERIAL_LIBRARY_VIDEO_DRAWER_PAGE_SIZE = 50

export const DEFAULT_MATERIAL_LIBRARY_FILTERS: MaterialLibraryFilters = {
  startMonth: '',
  endMonth: '',
  publishMonth: [],
  selectedCategory: MATERIAL_LIBRARY_ALL_VALUE,
  selectedModule: MATERIAL_LIBRARY_ALL_VALUE,
  selectedType: MATERIAL_LIBRARY_ALL_VALUE,
  selectedContent: MATERIAL_LIBRARY_ALL_VALUE,
  selectedEditor: MATERIAL_LIBRARY_ALL_VALUE,
}

export const MATERIAL_LIBRARY_METRIC_OPTIONS: MaterialLibraryMetricOption[] = [
  { key: 'spend', label: '消耗', group: '投放', type: 'currency', availability: 'available' },
  { key: 'impressions', label: '曝光', group: '投放', type: 'count', availability: 'available' },
  { key: 'threeSecondRate', label: '三秒停留率', group: '播放质量', type: 'percent', availability: 'available' },
  { key: 'completePlayRate', label: '完播率', group: '播放质量', type: 'percent', availability: 'available' },
  { key: 'ctr', label: '点击率', group: '播放质量', type: 'percent', availability: 'available' },
  {
    key: 'conversionRate',
    label: '转换率',
    group: '播放质量',
    type: 'percent',
    availability: 'available',
  },
  { key: 'messageOpen', label: '私信开口', group: '私信链路', type: 'count', availability: 'available' },
  { key: 'messageLead', label: '私信留资', group: '私信链路', type: 'count', availability: 'available' },
  { key: 'validLead', label: '有效线索', group: '线索质量', type: 'count', availability: 'available' },
  { key: 'invalidLead', label: '无效线索', group: '线索质量', type: 'count', availability: 'available' },
  { key: 'duplicateLead', label: '重单线索', group: '线索质量', type: 'count', availability: 'available' },
  { key: 'profileCreate', label: '建档量', group: '线索质量', type: 'count', availability: 'available' },
  {
    key: 'totalVisit',
    label: '新客到院',
    group: '新客产出',
    type: 'count',
    availability: 'available',
  },
  {
    key: 'totalDeal',
    label: '新客成交',
    group: '新客产出',
    type: 'count',
    availability: 'available',
  },
  { key: 'totalRevenue', label: '新客业绩', group: '新客产出', type: 'currency', availability: 'available' },
  { key: 'roi', label: 'ROI', group: '新客产出', type: 'ratio', availability: 'available' },
  { key: 'openRate', label: '开口率', group: '效率', type: 'percent', availability: 'available' },
  { key: 'leadRate', label: '留资率', group: '效率', type: 'percent', availability: 'available' },
  { key: 'validRate', label: '有效率', group: '效率', type: 'percent', availability: 'available' },
  { key: 'costPerEntry', label: '进线成本', group: '效率', type: 'currency', availability: 'available' },
  { key: 'costPerOpen', label: '开口成本', group: '效率', type: 'currency', availability: 'available' },
  { key: 'costPerLead', label: '留资成本', group: '效率', type: 'currency', availability: 'available' },
  { key: 'profileCost', label: '建档成本', group: '效率', type: 'currency', availability: 'available' },
  { key: 'costPerDeal', label: '成交成本', group: '效率', type: 'currency', availability: 'available' },
]

export const MATERIAL_LIBRARY_METRIC_GROUP_ORDER = [
  '投放',
  '播放质量',
  '私信链路',
  '线索质量',
  '新客产出',
  '效率',
] as const

export const MATERIAL_LIBRARY_DEFAULT_VISIBLE_METRICS: MaterialLibraryMetricKey[] = [
  'spend',
  'threeSecondRate',
  'completePlayRate',
  'ctr',
  'conversionRate',
  'messageOpen',
  'messageLead',
  'validLead',
  'invalidLead',
  'duplicateLead',
  'profileCreate',
  'totalVisit',
  'totalDeal',
  'totalRevenue',
  'roi',
  'costPerOpen',
  'costPerLead',
  'profileCost',
]

export const MATERIAL_LIBRARY_DEFAULT_METRIC_SCHEME: MetricScheme<MaterialLibraryMetricKey> = {
  id: MATERIAL_LIBRARY_DEFAULT_SCHEME_ID,
  name: '默认模板',
  selectedMetrics: MATERIAL_LIBRARY_DEFAULT_VISIBLE_METRICS,
  isDefault: true,
  source: 'recommended',
  createdAt: 'system',
  updatedAt: 'system',
}

const MATERIAL_LIBRARY_METRIC_KEY_SET = new Set<MaterialLibraryMetricKey>(
  MATERIAL_LIBRARY_METRIC_OPTIONS.map((item) => item.key),
)

export function isMaterialLibraryMetricKey(value: string): value is MaterialLibraryMetricKey {
  return MATERIAL_LIBRARY_METRIC_KEY_SET.has(value as MaterialLibraryMetricKey)
}

export const MATERIAL_LIBRARY_METRIC_SCHEME_STORAGE_CONFIG: MetricSchemeStorageConfig<MaterialLibraryMetricKey> = {
  storageKey: 'dy.material-library.metric-schemes.v2',
  defaultSchemeId: MATERIAL_LIBRARY_DEFAULT_SCHEME_ID,
  defaultMetricKeys: MATERIAL_LIBRARY_DEFAULT_VISIBLE_METRICS,
  defaultScheme: MATERIAL_LIBRARY_DEFAULT_METRIC_SCHEME,
  isMetricKey: isMaterialLibraryMetricKey,
}

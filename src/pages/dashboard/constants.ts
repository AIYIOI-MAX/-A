import type {
  DashboardMetricGroupConfig,
  DashboardMetricKey,
  DashboardMetricOption,
  DashboardQuickDateValue,
  DashboardTypeOption,
} from './types'

export const DASHBOARD_PAGE_PREFIX = 'dashboard-page'

export const DASHBOARD_MAX_METRICS = 16
export const DASHBOARD_MIN_METRICS = 1

export const DASHBOARD_METRIC_GROUPS: DashboardMetricGroupConfig[] = [
  {
    group: '投放指标',
    metrics: [
      { key: 'adCost', label: '广告消耗', type: 'currency', group: '投放指标' },
      { key: 'impressions', label: '曝光次数', type: 'number', group: '投放指标' },
      { key: 'clicks', label: '点击次数', type: 'number', group: '投放指标' },
      { key: 'fans', label: '涨粉数', type: 'number', group: '投放指标' },
      { key: 'messageEntry', label: '私信进线', type: 'number', group: '投放指标' },
      { key: 'messageOpen', label: '私信开口', type: 'number', group: '投放指标' },
      { key: 'groupBuyingLead', label: '团购线索', type: 'number', group: '投放指标' },
      { key: 'phone400', label: '400电话', type: 'number', group: '投放指标' },
      { key: 'orders', label: '下单数', type: 'number', group: '投放指标' },
      { key: 'formSubmit', label: '表单提交', type: 'number', group: '投放指标' },
      { key: 'messageLead', label: '私信留资', type: 'number', group: '投放指标' },
    ],
  },
  {
    group: '客资指标',
    metrics: [
      { key: 'totalLead', label: '总线索', type: 'number', group: '客资指标' },
      { key: 'newLead', label: '新客线索', type: 'number', group: '客资指标' },
      { key: 'validLead', label: '有效线索', type: 'number', group: '客资指标' },
      { key: 'invalidLead', label: '无效线索', type: 'number', group: '客资指标' },
      { key: 'duplicateLead', label: '重单线索', type: 'number', group: '客资指标' },
      { key: 'profileCreate', label: '建档数量', type: 'number', group: '客资指标' },
      { key: 'addV', label: '加V量', type: 'number', group: '客资指标' },
    ],
  },
  {
    group: '上门指标',
    metrics: [
      { key: 'firstVisit', label: '初诊到院', type: 'number', group: '上门指标' },
      { key: 'firstDeal', label: '初诊成交', type: 'number', group: '上门指标' },
      { key: 'firstRevenue', label: '初诊业绩', type: 'currency', group: '上门指标' },
      { key: 'repeatVisit', label: '复诊到院', type: 'number', group: '上门指标' },
      { key: 'repeatDeal', label: '复诊成交', type: 'number', group: '上门指标' },
      { key: 'repeatRevenue', label: '复诊业绩', type: 'currency', group: '上门指标' },
      { key: 'newRevenue', label: '新客业绩', type: 'currency', group: '上门指标' },
    ],
  },
  {
    group: '成本指标',
    metrics: [
      { key: 'costPerThousand', label: '千次曝光成本', type: 'currency', group: '成本指标' },
      { key: 'costPerClick', label: '单次点击成本', type: 'currency', group: '成本指标' },
      { key: 'costPerFan', label: '粉丝成本', type: 'currency', group: '成本指标' },
      { key: 'costPerEntry', label: '进线成本', type: 'currency', group: '成本指标' },
      { key: 'costPerOpen', label: '开口成本', type: 'currency', group: '成本指标' },
      { key: 'costPerLead', label: '线索成本', type: 'currency', group: '成本指标' },
      { key: 'costPerValidLead', label: '有效线索成本', type: 'currency', group: '成本指标' },
      { key: 'profileCost', label: '建档成本', type: 'currency', group: '成本指标' },
      { key: 'costPerAddV', label: '加V成本', type: 'currency', group: '成本指标' },
      { key: 'costPerVisit', label: '到院成本', type: 'currency', group: '成本指标' },
    ],
  },
  {
    group: '数据指标',
    metrics: [
      { key: 'clickRate', label: '点击率', type: 'percent', group: '数据指标' },
      { key: 'entryRate', label: '进线率', type: 'percent', group: '数据指标' },
      { key: 'openRate', label: '开口率', type: 'percent', group: '数据指标' },
      { key: 'leadRate', label: '留资率', type: 'percent', group: '数据指标' },
      { key: 'invalidRatio', label: '无效率', type: 'percent', group: '数据指标' },
      { key: 'profileRate', label: '建档率', type: 'percent', group: '数据指标' },
      { key: 'addVRate', label: '加V率', type: 'percent', group: '数据指标' },
      { key: 'duplicateRate', label: '重单率', type: 'percent', group: '数据指标' },
      { key: 'visitRate', label: '上门率', type: 'percent', group: '数据指标' },
      { key: 'firstDealRate', label: '初诊成交率', type: 'percent', group: '数据指标' },
      { key: 'repeatDealRate', label: '复诊成交率', type: 'percent', group: '数据指标' },
      { key: 'newCustomerDealRate', label: '新客成交率', type: 'percent', group: '数据指标' },
    ],
  },
  {
    group: '效能指标',
    metrics: [
      { key: 'firstUnitPrice', label: '初诊客单', type: 'currency', group: '效能指标' },
      { key: 'repeatUnitPrice', label: '复诊客单', type: 'currency', group: '效能指标' },
      { key: 'newCustomerUnitPrice', label: '新客客单', type: 'currency', group: '效能指标' },
      { key: 'roi', label: 'ROI', type: 'decimal', group: '效能指标' },
    ],
  },
]

export const DASHBOARD_METRIC_OPTIONS: DashboardMetricOption[] =
  DASHBOARD_METRIC_GROUPS.flatMap((group) => group.metrics)

const DASHBOARD_LEGACY_METRIC_OPTIONS: DashboardMetricOption[] = [
  { key: 'repeatContact', label: '重复触达', type: 'number', group: '客资指标' },
  { key: 'invalidRate', label: '无效占比', type: 'percent', group: '数据指标' },
  { key: 'costPerPhone', label: '电话成本', type: 'currency', group: '成本指标' },
  { key: 'dealRate', label: '成交率', type: 'percent', group: '数据指标' },
  { key: 'first客单', label: '初诊客单', type: 'currency', group: '效能指标' },
]

export const DASHBOARD_METRIC_OPTION_REGISTRY: DashboardMetricOption[] = [
  ...DASHBOARD_METRIC_OPTIONS,
  ...DASHBOARD_LEGACY_METRIC_OPTIONS,
]

export const DASHBOARD_DEFAULT_METRIC_KEYS: DashboardMetricKey[] = [
  'adCost',
  'messageOpen',
  'messageLead',
  'totalLead',
  'newLead',
  'validLead',
  'invalidLead',
  'duplicateLead',
  'profileCreate',
  'firstVisit',
  'firstDeal',
  'firstRevenue',
  'repeatVisit',
  'repeatRevenue',
  'newRevenue',
  'roi',
]

export const DASHBOARD_EMPTY_TYPE_OPTIONS: DashboardTypeOption[] = [
  {
    value: 'all',
    label: '全部',
    modules: [{ value: 'all', label: '全部' }],
  },
]

export const DASHBOARD_QUICK_DATE_OPTIONS: Array<{
  value: DashboardQuickDateValue
  label: string
}> = [
  { value: 'yesterday', label: '昨天' },
  { value: 'last3Days', label: '近三天' },
  { value: 'last7Days', label: '近七天' },
  { value: 'thisMonth', label: '本月' },
  { value: 'lastMonth', label: '上月' },
  { value: 'custom', label: '自定义' },
]
